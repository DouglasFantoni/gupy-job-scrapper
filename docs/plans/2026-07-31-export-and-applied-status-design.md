# Design: Vacancy JSON export + `applied_at` status

> **Status (2026-12-22): pendente de implementação.** Escrito em 2026-07-31, antes da nova API da Gupy (#6), settings/Docker (#7), ranking (#8) e paginação/exclusão em lote do frontend (#11). Nomes de arquivo, versões (ex.: Django 5) e trechos de código podem estar desatualizados: confira contra a `main` antes de executar.

**Date:** 2026-07-31  
**Status:** Approved (brainstorming)  
**Goal:** Let users multi-select vacancies, export ATS-agnostic JSON for clipboard handoff to the curriculum-optimizer agent, and record successful applications via `applied_at` (distinct from `viewed_at`).

**Companion spec (optimizer repo):** `../curriculum-optimizer/docs/superpowers/specs/2026-07-31-job-scraper-export-apply-design.md`

## Problem

Multi-select already exists for bulk delete. There is no export for the apply agent, and “viewed” is the only engagement signal — not enough to track candidaturas.

## Goals

1. **Exportar JSON** for the current selection → modal → copy full JSON.
2. Persist **`applied_at`** separately from **`viewed_at`**.
3. Authenticated endpoint so the optimizer skill can mark a vacancy applied after successful submit.
4. Keep payload and API ATS-neutral (multi-ATS scraping is future work).

## Non-goals

- Invoking Cursor / Agent from this UI (soft handoff only).
- Changing scrape / search behavior.
- Auto-marking applied when the user only opens the job URL.
- Full application history / rejection reasons in v1.

## Decisions

| Topic | Decision |
|--------|----------|
| Selection | Reuse existing `selectedVacancyIds` in `VacancyList` |
| Export UX | Button when `selectedCount > 0` → modal with pretty JSON + Copiar (`CopyButton`) |
| Applied field | `Vacancy.applied_at` nullable DateTime |
| Mark endpoint | `POST /api/vacancies/{id}/apply/` |
| Auth | Shared `JOB_SCRAPER_API_TOKEN`; `Authorization: Bearer <token>` |
| Idempotency | Second apply keeps original `applied_at`, returns 200 |
| Viewed | Unchanged; apply does not require or clear `viewed_at` |

## Export JSON schema

Produced by the frontend from selected `Vacancy` rows:

```json
{
  "exportedAt": "2026-07-31T20:00:00.000Z",
  "source": "job-scraper",
  "vacancies": [
    {
      "id": 123,
      "externalId": "<job_id from upstream when present>",
      "title": "<name>",
      "company": "<career_page_name>",
      "description": "<description>",
      "jobUrl": "<job_url>",
      "workplaceTypes": [],
      "city": "",
      "state": "",
      "country": "",
      "publishedDate": "<iso>",
      "ats": null
    }
  ]
}
```

Map current model fields:

| Export field | Model field |
|--------------|-------------|
| `id` | `id` |
| `externalId` | `job_id` |
| `title` | `name` |
| `company` | `career_page_name` |
| `description` | `description` |
| `jobUrl` | `job_url` |
| `workplaceTypes` | `workplace_types` |
| `city` / `state` / `country` | same |
| `publishedDate` | `published_date` (ISO) |
| `ats` | always `null` in v1 |

## Backend

### Model

- Add `applied_at = DateTimeField(null=True, blank=True)` on `Vacancy`.
- Optional property `is_applied` → `applied_at is not None`.
- Index on `applied_at` (optional, same pattern as `viewed_at`).

### Serializers

- Include `applied_at` and `is_applied` on list and detail serializers so the UI can badge rows.

### Endpoint

`POST /api/vacancies/{id}/apply/`

1. Validate `Authorization: Bearer` matches `JOB_SCRAPER_API_TOKEN` (env). Missing/wrong → `401`.
2. If `applied_at` is null → set to `timezone.now()` and save.
3. If already set → no-op, return current row.
4. Response: same shape as vacancy detail serializer (`200`).

Do **not** require this token for existing read/view/delete endpoints in v1 (single-user local app). Token is only for the cross-project mark-applied callback.

### Settings / env

```env
JOB_SCRAPER_API_TOKEN=shared-secret
```

Document in README (and `.env.example` if/when one exists). Token must match curriculum-optimizer’s `JOB_SCRAPER_API_TOKEN`.

## Frontend

1. Toolbar next to bulk delete: **Exportar JSON** when selection non-empty.
2. Modal: scrollable `<pre>` of pretty-printed JSON + `CopyButton` with the full string; close control.
3. Vacancy table: visual state when `applied_at` set (e.g. “Candidatada” + date), distinct from “Vista”.
4. Filters (optional v1 follow-up): hide applied — not required for first ship.

## Error handling

| Case | Behavior |
|------|----------|
| Export with empty selection | Button hidden/disabled |
| Apply without token | `401` |
| Apply unknown id | `404` |
| Soft-deleted vacancy apply | Allow mark if row still exists (agent may still have applied on ATS); or `404` if queryset excludes deleted — **prefer allow by pk** so callback works after delete |

**Decision:** resolve vacancy by primary key without requiring `deleted_at IS NULL`, so mark-applied still works if the user soft-deleted after applying on the ATS.

## Testing

- Model/migration: `applied_at` null by default.
- API: unauthorized → 401; authorized first call sets timestamp; second call unchanged timestamp.
- Serializer includes `applied_at` / `is_applied`.
- Frontend unit (optional): export builder maps fields correctly.

## Implementation order

1. Migration + serializer fields + apply action + token check.
2. Export modal + copy in `VacancyList` / toolbar.
3. Applied badge in table.
4. README env notes.

Coordinate go-live with optimizer skill `candidatar-vagas-export` so token and URL match.

# Vacancy Export + Applied Status Implementation Plan

> **Status (2026-12-22): pendente de implementação.** Escrito em 2026-07-31, antes da nova API da Gupy (#6), settings/Docker (#7), ranking (#8) e paginação/exclusão em lote do frontend (#11). Nomes de arquivo, versões (ex.: Django 5) e trechos de código podem estar desatualizados: confira contra a `main` antes de executar.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Multi-select **Exportar JSON** (modal + copy) and track candidaturas with `applied_at` via authenticated `POST /api/vacancies/{id}/apply/`.

**Architecture:** Reuse existing selection in `VacancyList`. Frontend builds ATS-agnostic export payload. Backend adds `applied_at`, serializers, and token-gated apply action (Bearer `JOB_SCRAPER_API_TOKEN`). Soft-deleted rows remain markable by pk.

**Tech Stack:** Django 5 + DRF, pytest/Django TestCase, Next.js + TypeScript + Jest, existing `CopyButton` / modal patterns.

**Spec:** `docs/plans/2026-07-31-export-and-applied-status-design.md`  
**Companion (optimizer):** `../curriculum-optimizer/docs/superpowers/plans/2026-07-31-candidatar-vagas-export.md`

## Global Constraints

- Export schema field names: `id`, `externalId`, `title`, `company`, `description`, `jobUrl`, `workplaceTypes`, `city`, `state`, `country`, `publishedDate`, `ats` (null in v1)
- `applied_at` distinct from `viewed_at`
- Apply auth: `Authorization: Bearer {JOB_SCRAPER_API_TOKEN}` only on apply endpoint
- Idempotent apply: keep original `applied_at`
- Apply resolves by pk even if `deleted_at` set
- User rule: do not commit unless the user explicitly asked to execute this plan

## File map

| Path | Responsibility |
|------|----------------|
| `apps/api/jobs/models.py` | `applied_at` + `is_applied` |
| `apps/api/jobs/migrations/0007_*.py` | Migration |
| `apps/api/jobs/serializers.py` | Expose `applied_at`, `is_applied` |
| `apps/api/jobs/views.py` | `apply` action + token check |
| `apps/api/scraper/settings.py` | Read `JOB_SCRAPER_API_TOKEN` |
| `apps/api/jobs/tests/test_views.py` | Apply endpoint tests |
| `apps/api/jobs/tests/test_models.py` | Model property test (if pattern exists) |
| `apps/frontend/lib/types.ts` | `applied_at?`, `is_applied` |
| `apps/frontend/lib/exportVacancies.ts` | Build export JSON |
| `apps/frontend/lib/__tests__/exportVacancies.test.ts` | Export builder tests |
| `apps/frontend/components/ExportVacanciesModal.tsx` | Modal + copy |
| `apps/frontend/components/VacancyList.tsx` | Export button + modal state |
| `apps/frontend/components/VacancyTable.tsx` | Applied badge |
| `README.md` | Env + export/apply docs |

---

### Task 1: Model `applied_at` + migration

**Files:**
- Modify: `apps/api/jobs/models.py`
- Create: `apps/api/jobs/migrations/0007_vacancy_applied_at.py` (via makemigrations)
- Modify: `apps/api/jobs/tests/test_models.py` (add test; create file section if needed)

**Interfaces:**
- Consumes: existing `Vacancy` model
- Produces: `Vacancy.applied_at: datetime | None`, `@property is_applied -> bool`

- [ ] **Step 1: Write failing model test**

In `apps/api/jobs/tests/test_models.py`, add (or create TestCase):

```python
from django.test import TestCase
from django.utils import timezone
from jobs.models import Vacancy
from datetime import date

class VacancyAppliedAtTestCase(TestCase):
    def test_is_applied_false_by_default(self):
        v = Vacancy.objects.create(
            job_id='applied-1',
            name='Dev',
            description='d',
            published_date=date.today(),
            job_url='https://example.com/1',
        )
        self.assertIsNone(v.applied_at)
        self.assertFalse(v.is_applied)

    def test_is_applied_true_when_set(self):
        v = Vacancy.objects.create(
            job_id='applied-2',
            name='Dev',
            description='d',
            published_date=date.today(),
            job_url='https://example.com/2',
            applied_at=timezone.now(),
        )
        self.assertTrue(v.is_applied)
```

- [ ] **Step 2: Run test — expect fail**

Run:

```bash
docker-compose exec backend pytest jobs/tests/test_models.py::VacancyAppliedAtTestCase -v
```

Expected: FAIL (`applied_at` / `is_applied` missing) — if docker not up, from `apps/api`: `pytest jobs/tests/test_models.py::VacancyAppliedAtTestCase -v`

- [ ] **Step 3: Add field + property**

In `Vacancy` in `apps/api/jobs/models.py`, after `deleted_at`:

```python
    applied_at = models.DateTimeField(null=True, blank=True)

    # in Meta.indexes, add:
    # models.Index(fields=['applied_at']),
```

Add property next to `is_deleted`:

```python
    @property
    def is_applied(self):
        return self.applied_at is not None
```

- [ ] **Step 4: Makemigrations + migrate**

```bash
docker-compose exec backend python manage.py makemigrations jobs --name vacancy_applied_at
docker-compose exec backend python manage.py migrate
```

- [ ] **Step 5: Run tests — expect pass**

```bash
docker-compose exec backend pytest jobs/tests/test_models.py::VacancyAppliedAtTestCase -v
```

Expected: PASS

- [ ] **Step 6: Commit** (only if user asked to execute)

```bash
git add apps/api/jobs/models.py apps/api/jobs/migrations/ apps/api/jobs/tests/test_models.py
git commit -m "$(cat <<'EOF'
feat: add Vacancy.applied_at distinct from viewed_at

EOF
)"
```

---

### Task 2: Serializers + apply endpoint + token

**Files:**
- Modify: `apps/api/scraper/settings.py`
- Modify: `apps/api/jobs/serializers.py`
- Modify: `apps/api/jobs/views.py`
- Modify: `apps/api/jobs/tests/test_views.py`

**Interfaces:**
- Consumes: `JOB_SCRAPER_API_TOKEN` env; vacancy pk
- Produces: `POST /api/vacancies/{id}/apply/` → 200 vacancy detail; 401 without/wrong token; idempotent

- [ ] **Step 1: Write failing API tests**

Append to `VacancyViewSetTestCase` in `apps/api/jobs/tests/test_views.py`:

```python
    def test_mark_applied_requires_token(self):
        response = self.client.post(f'/api/vacancies/{self.vacancy.id}/apply/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.vacancy.refresh_from_db()
        self.assertIsNone(self.vacancy.applied_at)

    def test_mark_applied_rejects_wrong_token(self):
        response = self.client.post(
            f'/api/vacancies/{self.vacancy.id}/apply/',
            HTTP_AUTHORIZATION='Bearer wrong',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_mark_applied_sets_timestamp(self):
        from django.test import override_settings
        with override_settings(JOB_SCRAPER_API_TOKEN='test-token'):
            response = self.client.post(
                f'/api/vacancies/{self.vacancy.id}/apply/',
                HTTP_AUTHORIZATION='Bearer test-token',
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data.get('is_applied'))
        self.assertIsNotNone(response.data.get('applied_at'))
        self.vacancy.refresh_from_db()
        self.assertIsNotNone(self.vacancy.applied_at)
        first = self.vacancy.applied_at
        with override_settings(JOB_SCRAPER_API_TOKEN='test-token'):
            response2 = self.client.post(
                f'/api/vacancies/{self.vacancy.id}/apply/',
                HTTP_AUTHORIZATION='Bearer test-token',
            )
        self.assertEqual(response2.status_code, status.HTTP_200_OK)
        self.vacancy.refresh_from_db()
        self.assertEqual(self.vacancy.applied_at, first)

    def test_mark_applied_works_when_soft_deleted(self):
        from django.utils import timezone
        from django.test import override_settings
        self.vacancy.deleted_at = timezone.now()
        self.vacancy.save()
        with override_settings(JOB_SCRAPER_API_TOKEN='test-token'):
            response = self.client.post(
                f'/api/vacancies/{self.vacancy.id}/apply/',
                HTTP_AUTHORIZATION='Bearer test-token',
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.vacancy.refresh_from_db()
        self.assertIsNotNone(self.vacancy.applied_at)
```

- [ ] **Step 2: Run tests — expect fail**

```bash
docker-compose exec backend pytest jobs/tests/test_views.py::VacancyViewSetTestCase::test_mark_applied_requires_token -v
```

Expected: FAIL (404 or 405 — action missing)

- [ ] **Step 3: Settings + serializers + view**

In `apps/api/scraper/settings.py` add near other env reads:

```python
JOB_SCRAPER_API_TOKEN = os.getenv('JOB_SCRAPER_API_TOKEN', '')
```

In `VacancySerializer` and `VacancyListSerializer` Meta.fields, add `'applied_at', 'is_applied'`. Ensure `is_applied` is `serializers.BooleanField(read_only=True)` like `is_viewed`.

In `VacancyViewSet` (`apps/api/jobs/views.py`):

```python
from django.conf import settings

def _check_scraper_api_token(request):
    expected = getattr(settings, 'JOB_SCRAPER_API_TOKEN', '') or ''
    auth = request.headers.get('Authorization', '') or request.META.get('HTTP_AUTHORIZATION', '')
    if not expected:
        return False
    if not auth.startswith('Bearer '):
        return False
    return auth[len('Bearer '):].strip() == expected

@action(detail=True, methods=['post'], url_path='apply')
def apply(self, request, pk=None):
    """Marca vaga como candidatada (applied_at). Requer Bearer token."""
    if not _check_scraper_api_token(request):
        return Response({'error': 'Unauthorized'}, status=status.HTTP_401_UNAUTHORIZED)
    try:
        vacancy = Vacancy.objects.get(pk=pk)
    except Vacancy.DoesNotExist:
        return Response({'error': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
    if not vacancy.applied_at:
        vacancy.applied_at = timezone.now()
        vacancy.save(update_fields=['applied_at', 'updated_at'])
    serializer = VacancySerializer(vacancy)
    return Response(serializer.data)
```

Note: do **not** use `get_object()` if the default queryset filters `deleted_at` — use `Vacancy.objects.get(pk=pk)` as above.

- [ ] **Step 4: Run apply tests**

```bash
docker-compose exec backend pytest jobs/tests/test_views.py::VacancyViewSetTestCase -v -k applied
```

Expected: PASS

- [ ] **Step 5: Commit** (only if user asked to execute)

```bash
git add apps/api/scraper/settings.py apps/api/jobs/serializers.py apps/api/jobs/views.py apps/api/jobs/tests/test_views.py
git commit -m "$(cat <<'EOF'
feat: add token-gated vacancy apply endpoint

EOF
)"
```

---

### Task 3: Frontend export builder + types

**Files:**
- Modify: `apps/frontend/lib/types.ts`
- Create: `apps/frontend/lib/exportVacancies.ts`
- Create: `apps/frontend/lib/__tests__/exportVacancies.test.ts`

**Interfaces:**
- Consumes: `Vacancy[]`
- Produces: `buildVacanciesExport(vacancies: Vacancy[]): VacancyExportPayload` and `VacancyExportItem` types matching spec

- [ ] **Step 1: Write failing Jest test**

Create `apps/frontend/lib/__tests__/exportVacancies.test.ts`:

```ts
import { buildVacanciesExport } from '../exportVacancies';
import { Vacancy } from '../types';

const vacancy: Vacancy = {
  id: 123,
  job_id: 'gupy-1',
  company_id: '',
  name: 'Tech Lead Frontend',
  description: 'JD',
  career_page_name: 'Acme',
  type: 'CLT',
  published_date: '2026-07-30T12:00:00.000Z',
  workplace_types: ['remote'],
  city: 'SP',
  state: 'SP',
  country: 'Brasil',
  job_url: 'https://example.com/job/1',
  is_viewed: false,
  is_deleted: false,
  is_applied: false,
  created_at: '2026-07-31T00:00:00.000Z',
  updated_at: '2026-07-31T00:00:00.000Z',
};

describe('buildVacanciesExport', () => {
  it('maps vacancies to export schema', () => {
    const payload = buildVacanciesExport([vacancy]);
    expect(payload.source).toBe('job-scraper');
    expect(payload.exportedAt).toEqual(expect.any(String));
    expect(payload.vacancies).toEqual([
      {
        id: 123,
        externalId: 'gupy-1',
        title: 'Tech Lead Frontend',
        company: 'Acme',
        description: 'JD',
        jobUrl: 'https://example.com/job/1',
        workplaceTypes: ['remote'],
        city: 'SP',
        state: 'SP',
        country: 'Brasil',
        publishedDate: '2026-07-30T12:00:00.000Z',
        ats: null,
      },
    ]);
  });
});
```

- [ ] **Step 2: Run test — expect fail**

```bash
docker-compose exec frontend pnpm test -- lib/__tests__/exportVacancies.test.ts
```

Expected: FAIL (module / types)

- [ ] **Step 3: Update types + implement builder**

In `apps/frontend/lib/types.ts` on `Vacancy`:

```ts
  applied_at?: string | null;
  is_applied: boolean;
```

Create `apps/frontend/lib/exportVacancies.ts`:

```ts
import { Vacancy } from './types';

export interface VacancyExportItem {
  id: number;
  externalId: string;
  title: string;
  company: string;
  description: string;
  jobUrl: string;
  workplaceTypes: string[];
  city: string;
  state: string;
  country: string;
  publishedDate: string;
  ats: null;
}

export interface VacancyExportPayload {
  exportedAt: string;
  source: 'job-scraper';
  vacancies: VacancyExportItem[];
}

export function buildVacanciesExport(vacancies: Vacancy[]): VacancyExportPayload {
  return {
    exportedAt: new Date().toISOString(),
    source: 'job-scraper',
    vacancies: vacancies.map((v) => ({
      id: v.id,
      externalId: v.job_id || '',
      title: v.name || '',
      company: v.career_page_name || '',
      description: v.description || '',
      jobUrl: v.job_url || '',
      workplaceTypes: Array.isArray(v.workplace_types) ? v.workplace_types : [],
      city: v.city || '',
      state: v.state || '',
      country: v.country || '',
      publishedDate: v.published_date || '',
      ats: null,
    })),
  };
}

export function stringifyVacanciesExport(vacancies: Vacancy[]): string {
  return JSON.stringify(buildVacanciesExport(vacancies), null, 2);
}
```

- [ ] **Step 4: Run test — expect pass**

```bash
docker-compose exec frontend pnpm test -- lib/__tests__/exportVacancies.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit** (only if user asked to execute)

```bash
git add apps/frontend/lib/types.ts apps/frontend/lib/exportVacancies.ts apps/frontend/lib/__tests__/exportVacancies.test.ts
git commit -m "$(cat <<'EOF'
feat: build ATS-agnostic vacancy export JSON

EOF
)"
```

---

### Task 4: Export modal + VacancyList button

**Files:**
- Create: `apps/frontend/components/ExportVacanciesModal.tsx`
- Modify: `apps/frontend/components/VacancyList.tsx`

**Interfaces:**
- Consumes: `stringifyVacanciesExport`, `CopyButton`, selected vacancies
- Produces: UI button **Exportar JSON** when `selectedCount > 0`

- [ ] **Step 1: Create modal component**

Create `apps/frontend/components/ExportVacanciesModal.tsx`:

```tsx
'use client';

import { useEffect } from 'react';
import CopyButton from './CopyButton';

interface ExportVacanciesModalProps {
  isOpen: boolean;
  onClose: () => void;
  jsonText: string;
}

export default function ExportVacanciesModal({
  isOpen,
  onClose,
  jsonText,
}: ExportVacanciesModalProps) {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black bg-opacity-50" />
      <div
        className="relative bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 p-6 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4 gap-2">
          <h3 className="text-lg font-semibold text-gray-900">Exportar JSON</h3>
          <CopyButton
            text={jsonText}
            label="Copiar JSON"
            successMessage="JSON copiado!"
          />
        </div>
        <pre className="flex-1 overflow-auto text-xs bg-gray-50 border border-gray-200 rounded p-3 whitespace-pre-wrap break-words">
          {jsonText}
        </pre>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire VacancyList**

In `VacancyList.tsx`:

1. Import `ExportVacanciesModal` and `stringifyVacanciesExport`.
2. State: ` cons [isExportOpen, setIsExportOpen] = useState(false)`.
3. `selectedVacancies` memo: `safeVacancies.filter(v => selectedVacancyIds.has(v.id))`.
4. `exportJsonText` memo: `stringifyVacanciesExport(selectedVacancies)` when selection non-empty else `''`.
5. Next to **Excluir Selecionadas**, add:

```tsx
<button
  onClick={() => setIsExportOpen(true)}
  className="bg-indigo-600 text-white px-2 sm:px-3 lg:px-4 py-1.5 sm:py-2 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 text-xs sm:text-sm whitespace-nowrap"
>
  Exportar JSON ({selectedCount})
</button>
```

(Only inside the `selectedCount > 0` branch, alongside delete.)

6. Render modal at bottom next to details modal:

```tsx
<ExportVacanciesModal
  isOpen={isExportOpen}
  onClose={() => setIsExportOpen(false)}
  jsonText={exportJsonText}
/>
```

- [ ] **Step 3: Manual smoke check**

With frontend running: select 2 vacancies → Exportar JSON → modal shows pretty JSON → Copiar JSON → toast success → paste elsewhere matches schema (`source`, `vacancies[0].jobUrl`).

- [ ] **Step 4: Commit** (only if user asked to execute)

```bash
git add apps/frontend/components/ExportVacanciesModal.tsx apps/frontend/components/VacancyList.tsx
git commit -m "$(cat <<'EOF'
feat: export selected vacancies as copyable JSON

EOF
)"
```

---

### Task 5: Applied badge in table

**Files:**
- Modify: `apps/frontend/components/VacancyTable.tsx`

**Interfaces:**
- Consumes: `vacancy.is_applied`, `vacancy.applied_at`
- Produces: visible “Candidatada” distinct from viewed opacity

- [ ] **Step 1: Show applied state on title cell**

In the title `<td>`, under the link (or beside it), when `vacancy.is_applied`:

```tsx
{vacancy.is_applied && (
  <span className="mt-1 inline-block text-[10px] sm:text-xs font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
    Candidatada
    {vacancy.applied_at
      ? ` · ${formatDate(vacancy.applied_at)}`
      : ''}
  </span>
)}
```

Keep `is_viewed` opacity behavior; applied badge must still be readable (do not rely on opacity alone). Prefer slightly stronger text color if row is dimmed, or place badge outside opacity if needed — simplest: keep badge inside row; emerald text remains visible enough at opacity-60.

- [ ] **Step 2: Manual check**

Mark a vacancy applied via API with token; refresh list; badge shows; viewed-only rows do not show “Candidatada”.

- [ ] **Step 3: Commit** (only if user asked to execute)

```bash
git add apps/frontend/components/VacancyTable.tsx
git commit -m "$(cat <<'EOF'
feat: show Candidatada badge from applied_at

EOF
)"
```

---

### Task 6: README env + API notes

**Files:**
- Modify: `README.md`

**Interfaces:**
- Documents `JOB_SCRAPER_API_TOKEN`, export UX, apply endpoint

- [ ] **Step 1: Document in README**

Under API Endpoints → Vacancies, add:

```markdown
- `POST /api/vacancies/{id}/apply/` - Marcar como candidatada (`applied_at`). Requer header `Authorization: Bearer <JOB_SCRAPER_API_TOKEN>`.
```

Under Configuração / env, add:

```env
JOB_SCRAPER_API_TOKEN=shared-secret
```

Note: must match curriculum-optimizer `JOB_SCRAPER_API_TOKEN`. Mention **Exportar JSON** on multi-select for clipboard handoff to the optimizer skill `candidatar-vagas-export`.

- [ ] **Step 2: Commit** (only if user asked to execute)

```bash
git add README.md
git commit -m "$(cat <<'EOF'
docs: document vacancy export and apply token API

EOF
)"
```

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| `applied_at` + `is_applied` | Task 1 |
| Serializers expose fields | Task 2 |
| `POST .../apply/` + Bearer | Task 2 |
| Idempotent apply | Task 2 |
| Soft-deleted markable | Task 2 |
| Export JSON schema | Task 3 |
| Modal + Copiar | Task 4 |
| Multi-select button | Task 4 |
| UI badge | Task 5 |
| README | Task 6 |

## Suggested execution order vs optimizer

1. This plan Tasks 1–2 (API ready)
2. Optimizer mark-applied helper smoke test
3. This plan Tasks 3–6 (UI)
4. Optimizer skill + end-to-end paste apply

# Fila de vagas (apply-queue.json)

Quem lê: o orquestrador, ao montar a lista de vagas.

Na Fase 0 a fila é um arquivo, `{{OUTPUT_DIR}}/apply-queue.json`. A fila na API (modelo
`Application`, endpoints, botão e toggle na tela) fica para a Fase 1. A skill só lê o arquivo,
nunca reescreve.

## Formato (versão 1)

| Campo | Tipo | Obrigatório | Notas |
|---|---|---|---|
| `version` | int | sim | `1`. Outro valor: a skill para e avisa |
| `generated_at` | string ISO 8601 | não | quando o arquivo foi gerado |
| `source` | objeto | não | `tool` ("gupy-job-scrapper" ou "manual"), `search_id`, `config_name`, `min_score`, `ordering` ("score" ou "date") |
| `options` | objeto | não | `review_before_submit` (bool). Se presente, vale para a rodada no lugar de `REVIEW_BEFORE_SUBMIT`. `false` com a config ligada: o orquestrador avisa no "ok" antes do primeiro envio |
| `jobs` | lista | sim | na ordem em que a pessoa quer candidatar (a skill ainda aplica `job-selection.md`) |
| `jobs[].job_url` | string | sim | `https://<empresa>.gupy.io/jobs/<id>` |
| `jobs[].name` | string | sim | título |
| `jobs[].vacancy_id` | int | não | id na app |
| `jobs[].job_id` | string | não | id da vaga na Gupy |
| `jobs[].company` | string | não | `career_page_name` |
| `jobs[].type` | string | não | tipo da Gupy (`vacancy_type_effective` etc.) |
| `jobs[].regime` | string | não | `clt`, `pj`, `outro`, `desconhecido` |
| `jobs[].workplace_types` | lista | não | `remote`, `hybrid`, `on-site` |
| `jobs[].city`, `state`, `country` | string | não | |
| `jobs[].published_date` | string ISO 8601 | não | |
| `jobs[].score` | int ou null | não | nota de aderência, 0 a 100 |
| `jobs[].matched_keywords`, `penalized_keywords` | lista | não | |
| `jobs[].selected_by_user` | bool | não | `true` = marcada na mão (exceção do `job-selection.md`) |
| `jobs[].description` | string | não | texto da vaga. Se faltar, a skill lê da página |

## Regras de leitura

- Arquivo em `{{OUTPUT_DIR}}/apply-queue.json`. A skill só lê; nunca reescreve.
- Item sem `job_url` ou `name`: ignorado e listado como "item inválido" no relatório.
- `job_url` repetida: fica a primeira.
- Campo desconhecido: ignorado, para o formato poder crescer sem quebrar.
- Como gerar: pelo comando `python manage.py export_apply_queue` (veja o README), a mão, ou
  colando uma lista de URLs na conversa. Nesse último caso a skill monta o mesmo formato em
  memória.

## Exemplo

O arquivo `apply-queue.example.json`, desta mesma pasta, é a cópia canônica. Os dados são
inventados.

```json
{
  "version": 1,
  "generated_at": "2026-12-22T14:30:00-03:00",
  "source": {
    "tool": "gupy-job-scrapper",
    "search_id": 3,
    "config_name": "Busca de exemplo",
    "min_score": 50,
    "ordering": "score"
  },
  "jobs": [
    {
      "job_url": "https://empresa-exemplo.gupy.io/jobs/5550101",
      "name": "Analista de Atendimento",
      "vacancy_id": 12,
      "job_id": "5550101",
      "company": "Empresa Exemplo",
      "type": "vacancy_type_effective",
      "regime": "clt",
      "workplace_types": ["remote"],
      "city": "Cidade Exemplo",
      "state": "SC",
      "country": "Brasil",
      "published_date": "2026-12-20T09:00:00-03:00",
      "score": 80,
      "matched_keywords": ["excel", "sap"],
      "penalized_keywords": [],
      "selected_by_user": false,
      "description": "Atendimento a clientes por chat e e-mail. Desejável Excel."
    },
    {
      "job_url": "https://outra-empresa.gupy.io/jobs/5550102",
      "name": "Analista Administrativo",
      "vacancy_id": 15,
      "job_id": "5550102",
      "company": "Outra Empresa",
      "type": "vacancy_legal_entity",
      "regime": "pj",
      "workplace_types": ["hybrid"],
      "city": "Cidade Vizinha",
      "state": "SC",
      "country": "Brasil",
      "published_date": "2026-12-18T09:00:00-03:00",
      "score": 40,
      "matched_keywords": [],
      "penalized_keywords": ["plantão"],
      "selected_by_user": true
    }
  ]
}
```

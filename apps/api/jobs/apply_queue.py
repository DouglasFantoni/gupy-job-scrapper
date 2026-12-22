"""
Monta a fila de vagas que a skill gupy-apply lê (apply-queue.json, versão 1).

O formato está documentado em .claude/skills/gupy-apply/references/apply-queue.md.
A função fica aqui, fora do comando, para um endpoint futuro reaproveitar.
"""
from typing import Iterable, Optional

from django.utils import timezone

from jobs.ranking import score_vacancy

QUEUE_VERSION = 1


def regime_from_type(job_type: Optional[str]) -> str:
    """Traduz o tipo da vaga na Gupy para o regime usado pela skill."""
    if not job_type:
        return 'desconhecido'
    if job_type == 'vacancy_type_effective':
        return 'clt'
    if job_type == 'vacancy_legal_entity':
        return 'pj'
    return 'outro'


def build_apply_queue(
    search,
    vacancies: Iterable,
    *,
    selected_ids=None,
    min_score: Optional[int] = None,
    limit: Optional[int] = None,
    include_description: bool = True,
    review_before_submit: Optional[bool] = None,
    now=None,
) -> dict:
    selected_ids = set(selected_ids or [])
    config = search.config

    rows = []
    for vacancy in vacancies:
        ranking = score_vacancy(
            vacancy.name,
            vacancy.description,
            config.preferred_keywords,
            config.penalty_keywords,
        )
        selected = vacancy.id in selected_ids
        score = ranking['score']
        # vaga marcada na mão e vaga sem nota não são cortadas pela nota mínima
        if min_score is not None and score is not None and score < min_score and not selected:
            continue
        rows.append((vacancy, ranking, selected))

    # sort estável: no empate fica a ordem de entrada (mais recente primeiro)
    rows.sort(key=lambda row: (row[1]['score'] is None, -(row[1]['score'] or 0)))
    if limit is not None:
        rows = rows[:limit]

    jobs = []
    for vacancy, ranking, selected in rows:
        job = {
            'job_url': vacancy.job_url,
            'name': vacancy.name,
            'vacancy_id': vacancy.id,
            'job_id': vacancy.job_id,
            'company': vacancy.career_page_name,
            'type': vacancy.type,
            'regime': regime_from_type(vacancy.type),
            'workplace_types': vacancy.workplace_types,
            'city': vacancy.city,
            'state': vacancy.state,
            'country': vacancy.country,
            'published_date': vacancy.published_date.isoformat() if vacancy.published_date else None,
            'score': ranking['score'],
            'matched_keywords': ranking['matched_keywords'],
            'penalized_keywords': ranking['penalized_keywords'],
            'selected_by_user': selected,
        }
        if include_description:
            job['description'] = vacancy.description
        jobs.append(job)

    # sem nenhuma nota, a ordem que vale é a de entrada (publicação mais recente primeiro)
    ordering = 'score' if any(job['score'] is not None for job in jobs) else 'date'
    queue = {
        'version': QUEUE_VERSION,
        'generated_at': (now or timezone.now()).isoformat(),
        'source': {
            'tool': 'gupy-job-scrapper',
            'search_id': search.id,
            'config_name': config.name,
            'min_score': min_score,
            'ordering': ordering,
        },
    }
    if review_before_submit is not None:
        queue['options'] = {'review_before_submit': review_before_submit}
    queue['jobs'] = jobs
    return queue

import math
import random
import time
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone
import requests
from urllib.parse import quote, urlencode
from typing import List, Dict, Tuple, Optional
from concurrent.futures import ThreadPoolExecutor, as_completed
import logging

logger = logging.getLogger(__name__)

MAX_WORKERS = 10
MAX_PAGE_SIZE = 100
# A API recusa (HTTP 400) janelas com offset + limit > 10000.
MAX_RESULT_WINDOW = 10_000
# Só com limit=10 a API devolve o total real em pagination.total
# (com limit maior ele vem limitado a 100).
TOTAL_PROBE_LIMIT = 10
RETRY_STATUS_CODES = (429, 500, 502, 503, 504)
# Teto para a espera pedida em Retry-After, para um valor absurdo não travar a busca.
MAX_RETRY_AFTER = 60.0

HEADERS = {
    'accept': 'application/json, text/plain, */*',
    'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8',
    'origin': 'https://portal.gupy.io',
    'referer': 'https://portal.gupy.io/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
}

API_BASE_URL = "https://portal.gupy.io/api/job-search/jobs"


class GupyAPIError(Exception):
    """Falha ao consultar a API da Gupy."""


def build_api_url(
    keyword: str,
    offset: int = 0,
    limit: int = MAX_PAGE_SIZE,
    workplace_types: Optional[List[str]] = None,
    state: Optional[str] = None,
    country: Optional[str] = None,
    job_types: Optional[List[str]] = None
) -> str:
    params = {
        "jobName": keyword,
        "offset": offset,
        "limit": min(limit, MAX_PAGE_SIZE),
    }

    if workplace_types:
        params["workplaceType"] = ','.join(workplace_types)

    if state and state.strip():
        params["state"] = state.strip()

    # A API atual ignora este filtro; mantido por compatibilidade.
    if country and country.strip():
        params["country"] = country.strip()

    if job_types:
        params["type"] = ','.join(job_types)

    return f"{API_BASE_URL}?{urlencode(params, quote_via=quote)}"


def _retry_after_seconds(response) -> Optional[float]:
    """Segundos pedidos no header Retry-After (número ou data HTTP), ou None."""
    value = (getattr(response, 'headers', None) or {}).get('Retry-After')
    if not isinstance(value, str) or not value.strip():
        return None
    value = value.strip()
    try:
        seconds = float(value)
    except ValueError:
        try:
            when = parsedate_to_datetime(value)
        except (TypeError, ValueError):
            return None
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        seconds = (when - datetime.now(timezone.utc)).total_seconds()
    if not math.isfinite(seconds):
        # 'nan'/'inf' passam no float(); nan quebraria o time.sleep
        return None
    return min(max(seconds, 0.0), MAX_RETRY_AFTER)


def _backoff_delay(attempt: int, backoff: float, response=None) -> float:
    """Espera antes da próxima tentativa.

    Em 429 com Retry-After respeita o header; senão backoff exponencial com
    jitter, para as threads paralelas não baterem na API todas juntas.
    """
    if response is not None and response.status_code == 429:
        retry_after = _retry_after_seconds(response)
        if retry_after is not None:
            return retry_after
    return backoff * (2 ** attempt) + random.uniform(0, backoff)


def _get_json(session: requests.Session, url: str, retries: int = 3, backoff: float = 1.0) -> Dict:
    """GET com retries (backoff exponencial com jitter) para 429/5xx e erros de rede.

    Levanta GupyAPIError quando esgota as tentativas ou em erro não recuperável.
    """
    last_exc: Optional[Exception] = None

    for attempt in range(retries):
        try:
            logger.debug("GET %s (tentativa %d/%d)", url, attempt + 1, retries)
            response = session.get(url, timeout=30)
            if response.status_code in RETRY_STATUS_CODES:
                raise requests.HTTPError(f"HTTP {response.status_code}", response=response)
            response.raise_for_status()
            return response.json()
        except (requests.RequestException, ValueError) as e:
            last_exc = e
            error_response = getattr(e, 'response', None)
            status = getattr(error_response, 'status_code', None)
            if status is not None and 400 <= status < 500 and status != 429:
                break
            if attempt < retries - 1:
                logger.debug("Falha em %s (%s); nova tentativa", url, e)
                time.sleep(_backoff_delay(attempt, backoff, error_response))

    raise GupyAPIError(f"Falha ao buscar {url}: {last_exc}") from last_exc


def fetch_jobs_from_api(
    keyword: str,
    offset: int = 0,
    limit: int = MAX_PAGE_SIZE,
    workplace_types: Optional[List[str]] = None,
    state: Optional[str] = None,
    country: Optional[str] = None,
    job_types: Optional[List[str]] = None
) -> Tuple[List[Dict], int]:
    """Busca uma única página. Levanta GupyAPIError em caso de falha."""
    url = build_api_url(keyword, offset, limit, workplace_types, state, country, job_types)

    with requests.Session() as session:
        session.headers.update(HEADERS)
        json_data = _get_json(session, url)

    jobs = json_data.get('data') or []
    total = (json_data.get('pagination') or {}).get('total', len(jobs))
    return jobs, total


def fetch_all_jobs_from_api(
    keyword: str,
    workplace_types: Optional[List[str]] = None,
    state: Optional[str] = None,
    country: Optional[str] = None,
    job_types: Optional[List[str]] = None
) -> Tuple[List[Dict], int]:
    """Busca todas as vagas de uma palavra-chave (até 10000, limite da API).

    Descobre o total com uma chamada limit=10 e depois busca páginas de 100
    em paralelo. Levanta GupyAPIError se qualquer chamada falhar.
    """
    filters = (workplace_types, state, country, job_types)

    with requests.Session() as session:
        session.headers.update(HEADERS)

        probe = _get_json(session, build_api_url(keyword, 0, TOTAL_PROBE_LIMIT, *filters))
        total = int((probe.get('pagination') or {}).get('total') or 0)

        if total == 0:
            return [], 0

        capped = min(total, MAX_RESULT_WINDOW)
        if capped < total:
            logger.warning(
                "'%s': %d vagas disponíveis, limitado às primeiras %d pela API",
                keyword, total, capped
            )

        offsets = list(range(0, capped, MAX_PAGE_SIZE))
        logger.info(f"Buscando {len(offsets)} páginas em paralelo para '{keyword}' (total: {total} vagas)")

        pages: Dict[int, List[Dict]] = {}
        executor = ThreadPoolExecutor(max_workers=MAX_WORKERS)
        try:
            futures = {
                executor.submit(
                    _get_json,
                    session,
                    build_api_url(
                        keyword, offset, min(MAX_PAGE_SIZE, MAX_RESULT_WINDOW - offset), *filters
                    )
                ): offset
                for offset in offsets
            }
            for future in as_completed(futures):
                # GupyAPIError propaga
                pages[futures[future]] = future.result().get('data') or []
                logger.debug(
                    "'%s': página offset=%d com %d vagas",
                    keyword, futures[future], len(pages[futures[future]])
                )
        except BaseException:
            # Uma página falhou: o resultado da palavra-chave já está perdido,
            # então descarta as páginas que ainda não começaram em vez de
            # esperar por elas (e pelos retries delas).
            executor.shutdown(wait=True, cancel_futures=True)
            raise
        else:
            executor.shutdown(wait=True)

    jobs: List[Dict] = []
    seen = set()
    for offset in sorted(pages):
        for job in pages[offset]:
            job_id = job.get('id')
            if job_id in seen:
                continue
            seen.add(job_id)
            jobs.append(job)

    return jobs, total

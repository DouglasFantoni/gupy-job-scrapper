import threading
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from unittest.mock import MagicMock, patch
from urllib.parse import urlparse, parse_qs

import pytest
import requests

from gupy_scraper import api_client
from gupy_scraper.api_client import GupyAPIError, build_api_url, fetch_all_jobs_from_api


def make_response(payload=None, status=200, headers=None):
    resp = MagicMock()
    resp.status_code = status
    resp.headers = headers or {}
    resp.json.return_value = payload
    if status >= 400:
        resp.raise_for_status.side_effect = requests.HTTPError(f"HTTP {status}", response=resp)
    return resp


def make_api(total, jobs_by_offset=None):
    """Simula a API: limit=10 devolve o total real; limit=100 devolve páginas."""
    calls = []

    def get(url, timeout=None):
        qs = parse_qs(urlparse(url).query)
        offset, limit = int(qs['offset'][0]), int(qs['limit'][0])
        calls.append((offset, limit))
        if limit == 10:
            return make_response({'data': [], 'pagination': {'total': total, 'limit': 10}})
        n = max(0, min(limit, total - offset))
        data = [{'id': offset + i} for i in range(n)]
        return make_response({'data': data, 'pagination': {'total': 100, 'limit': limit}})

    return get, calls


@pytest.fixture(autouse=True)
def no_sleep():
    with patch('gupy_scraper.api_client.time.sleep') as s:
        yield s


class TestBuildApiUrl:
    def test_new_endpoint_and_param_names(self):
        url = build_api_url('python', workplace_types=['remote', 'hybrid'],
                            state='São Paulo', job_types=['vacancy_legal_entity', 'vacancy_type_internship'])
        assert url.startswith('https://portal.gupy.io/api/job-search/jobs?')
        qs = parse_qs(urlparse(url).query)
        assert qs['jobName'] == ['python']
        assert qs['workplaceType'] == ['remote,hybrid']
        assert qs['type'] == ['vacancy_legal_entity,vacancy_type_internship']
        assert qs['state'] == ['São Paulo']
        assert 'workplaceTypes' not in qs and 'jobTypes' not in qs
        assert 'S%C3%A3o%20Paulo' in url

    def test_limit_is_capped_at_100(self):
        assert 'limit=100' in build_api_url('x', limit=500)

    def test_optional_filters_omitted(self):
        qs = parse_qs(urlparse(build_api_url('x')).query)
        assert set(qs) == {'jobName', 'offset', 'limit'}


class TestFetchAll:
    def run(self, total):
        get, calls = make_api(total)
        with patch('gupy_scraper.api_client.requests.Session') as S:
            S.return_value.__enter__.return_value.get.side_effect = get
            jobs, t = fetch_all_jobs_from_api('python')
        return jobs, t, calls

    def test_zero_total(self):
        jobs, total, calls = self.run(0)
        assert (jobs, total) == ([], 0)
        assert calls == [(0, 10)]

    def test_uses_probe_total_and_pages_of_100(self):
        jobs, total, calls = self.run(250)
        assert total == 250
        assert len(jobs) == 250
        assert [j['id'] for j in jobs] == list(range(250))
        assert calls[0] == (0, 10)
        assert sorted(calls[1:]) == [(0, 100), (100, 100), (200, 100)]

    def test_debug_logs_urls_and_pages(self, caplog):
        with caplog.at_level('DEBUG', logger='gupy_scraper'):
            self.run(150)
        msgs = [r.getMessage() for r in caplog.records if r.levelname == 'DEBUG']
        assert any(m.startswith('GET https://') for m in msgs)
        assert any("página offset=100 com 50 vagas" in m for m in msgs)

    def test_no_debug_logs_at_info(self, caplog):
        with caplog.at_level('INFO', logger='gupy_scraper'):
            self.run(150)
        assert not [r for r in caplog.records if r.levelname == 'DEBUG']

    def test_caps_at_10000_window(self):
        jobs, total, calls = self.run(15000)
        assert total == 15000
        assert len(jobs) == 10000
        page_calls = sorted(calls[1:])
        assert page_calls[0] == (0, 100)
        assert page_calls[-1] == (9900, 100)
        assert all(off + lim <= 10000 for off, lim in page_calls)

    def test_dedupes_by_id(self):
        def get(url, timeout=None):
            qs = parse_qs(urlparse(url).query)
            if qs['limit'] == ['10']:
                return make_response({'data': [], 'pagination': {'total': 150}})
            off = int(qs['offset'][0])
            data = [{'id': 1}, {'id': 2}] if off == 0 else [{'id': 2}, {'id': 3}]
            return make_response({'data': data})

        with patch('gupy_scraper.api_client.requests.Session') as S:
            S.return_value.__enter__.return_value.get.side_effect = get
            jobs, _ = fetch_all_jobs_from_api('python')
        assert [j['id'] for j in jobs] == [1, 2, 3]

    def test_page_failure_raises(self):
        def get(url, timeout=None):
            qs = parse_qs(urlparse(url).query)
            if qs['limit'] == ['10']:
                return make_response({'data': [], 'pagination': {'total': 250}})
            if qs['offset'] == ['100']:
                return make_response(status=500)
            return make_response({'data': [{'id': int(qs['offset'][0])}]})

        with patch('gupy_scraper.api_client.requests.Session') as S:
            S.return_value.__enter__.return_value.get.side_effect = get
            with pytest.raises(GupyAPIError):
                fetch_all_jobs_from_api('python')


class TestGetJson:
    def test_retries_then_succeeds(self, no_sleep):
        session = MagicMock()
        session.get.side_effect = [make_response(status=503), make_response(status=429),
                                   make_response({'ok': True})]
        assert api_client._get_json(session, 'u') == {'ok': True}
        assert session.get.call_count == 3
        assert no_sleep.call_count == 2

    def test_raises_after_retries(self):
        session = MagicMock()
        session.get.return_value = make_response(status=500)
        with pytest.raises(GupyAPIError):
            api_client._get_json(session, 'u')
        assert session.get.call_count == 3

    def test_no_retry_on_client_error(self):
        session = MagicMock()
        session.get.return_value = make_response(status=400)
        with pytest.raises(GupyAPIError):
            api_client._get_json(session, 'u')
        assert session.get.call_count == 1

    def test_network_error_and_invalid_json(self):
        session = MagicMock()
        session.get.side_effect = requests.ConnectionError('boom')
        with pytest.raises(GupyAPIError):
            api_client._get_json(session, 'u')
        bad = make_response()
        bad.json.side_effect = ValueError('bad json')
        session.get.side_effect = None
        session.get.return_value = bad
        with pytest.raises(GupyAPIError):
            api_client._get_json(session, 'u')


class TestBackoff:
    def test_429_respects_retry_after_seconds(self, no_sleep):
        session = MagicMock()
        session.get.side_effect = [make_response(status=429, headers={'Retry-After': '7'}),
                                   make_response({'ok': True})]
        assert api_client._get_json(session, 'u') == {'ok': True}
        no_sleep.assert_called_once_with(7.0)

    def test_429_respects_retry_after_http_date(self, no_sleep):
        when = datetime.now(timezone.utc) + timedelta(seconds=30)
        session = MagicMock()
        session.get.side_effect = [
            make_response(status=429, headers={'Retry-After': format_datetime(when, usegmt=True)}),
            make_response({'ok': True}),
        ]
        api_client._get_json(session, 'u')
        assert 25 <= no_sleep.call_args.args[0] <= 30

    def test_retry_after_is_capped(self, no_sleep):
        session = MagicMock()
        session.get.side_effect = [make_response(status=429, headers={'Retry-After': '3600'}),
                                   make_response({'ok': True})]
        api_client._get_json(session, 'u')
        no_sleep.assert_called_once_with(api_client.MAX_RETRY_AFTER)

    def test_invalid_retry_after_falls_back_to_backoff(self, no_sleep):
        session = MagicMock()
        session.get.side_effect = [make_response(status=429, headers={'Retry-After': 'logo'}),
                                   make_response({'ok': True})]
        api_client._get_json(session, 'u', backoff=1.0)
        assert 1.0 <= no_sleep.call_args.args[0] <= 2.0

    @pytest.mark.parametrize('value', ['nan', 'NaN', 'inf', '-inf', 'Infinity'])
    def test_non_finite_retry_after_falls_back_to_backoff(self, no_sleep, value):
        session = MagicMock()
        session.get.side_effect = [make_response(status=429, headers={'Retry-After': value}),
                                   make_response({'ok': True})]
        assert api_client._get_json(session, 'u', backoff=1.0) == {'ok': True}
        assert 1.0 <= no_sleep.call_args.args[0] <= 2.0

    def test_exponential_backoff_with_jitter(self, no_sleep):
        session = MagicMock()
        session.get.return_value = make_response(status=503, headers={'Retry-After': '50'})
        with patch('gupy_scraper.api_client.random.uniform', return_value=0.25) as uniform:
            with pytest.raises(GupyAPIError):
                api_client._get_json(session, 'u', retries=3, backoff=1.0)
        # Retry-After só vale para 429; 5xx usa backoff * 2**tentativa + jitter
        assert [c.args[0] for c in no_sleep.call_args_list] == [1.25, 2.25]
        uniform.assert_called_with(0, 1.0)


class TestCancelOnFailure:
    def test_pending_pages_are_cancelled_after_a_failure(self):
        release = threading.Event()
        page_offsets = []
        lock = threading.Lock()

        def get(url, timeout=None):
            qs = parse_qs(urlparse(url).query)
            if qs['limit'] == ['10']:
                return make_response({'data': [], 'pagination': {'total': 2000}})
            offset = int(qs['offset'][0])
            with lock:
                page_offsets.append(offset)
            if offset == 0:
                return make_response(status=500)
            # as outras páginas ficam presas até a falha ser tratada
            release.wait(timeout=5)
            return make_response({'data': [{'id': offset}]})

        timer = threading.Timer(0.3, release.set)
        timer.start()
        try:
            with patch('gupy_scraper.api_client.requests.Session') as S:
                S.return_value.__enter__.return_value.get.side_effect = get
                with pytest.raises(GupyAPIError):
                    fetch_all_jobs_from_api('python')
        finally:
            release.set()
            timer.cancel()

        fetched = set(page_offsets)
        # 20 páginas, 10 workers: as que ainda estavam na fila não são buscadas
        assert len(fetched) < 20
        assert max(fetched) < 1900

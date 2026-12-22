from unittest.mock import MagicMock, patch
from urllib.parse import urlparse, parse_qs

import pytest
import requests

from gupy_scraper import api_client
from gupy_scraper.api_client import GupyAPIError, build_api_url, fetch_all_jobs_from_api


def make_response(payload=None, status=200):
    resp = MagicMock()
    resp.status_code = status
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

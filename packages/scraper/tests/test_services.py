from unittest.mock import patch

import pytest

from gupy_scraper import JobScraperService, GupyAPIError


def job(**overrides):
    base = {
        'id': 1,
        'name': 'Dev Python',
        'description': 'Vaga para python',
        'publishedDate': '2026-12-14T18:40:17.825Z',
        'workplaceType': 'remote',
        'jobUrl': 'https://empresa.gupy.io/job/abc',
        'city': 'Recife',
        'state': 'Pernambuco',
    }
    base.update(overrides)
    return base


class TestProcessJob:
    def test_workplace_type_string_accepted(self):
        svc = JobScraperService(workplace_types=['remote'])
        ok, reason, data = svc.process_job(job())
        assert ok and reason == 'salva'
        assert data['workplace_types'] == ['remote']
        assert data['company_id'] == ''
        assert data['country'] == ''

    def test_workplace_type_string_rejected(self):
        svc = JobScraperService(workplace_types=['remote'])
        ok, reason, _ = svc.process_job(job(workplaceType='on-site'))
        assert not ok and reason == 'workplace_type_nao_permitido'

    def test_workplace_type_null_with_filter_rejected(self):
        svc = JobScraperService(workplace_types=['remote'])
        ok, reason, _ = svc.process_job(job(workplaceType=None))
        assert not ok and reason == 'workplace_type_nao_permitido'

    def test_legacy_list_format_still_works(self):
        svc = JobScraperService(workplace_types=['hybrid'])
        ok, _, data = svc.process_job(job(workplaceType=None, workplaceTypes=['hybrid']))
        assert ok and data['workplace_types'] == ['hybrid']

    def test_inactive_job_url(self):
        svc = JobScraperService()
        ok, reason, _ = svc.process_job(job(jobUrl='https://wk&103300&inactive.gupy.io/job/x'))
        assert not ok and reason == 'vaga_inativa'

    def test_null_job_url_does_not_crash(self):
        svc = JobScraperService()
        ok, _, data = svc.process_job(job(jobUrl=None))
        assert ok and data['job_url'] == ''


class TestSearchJobs:
    @patch('gupy_scraper.services.fetch_all_jobs_from_api')
    def test_salva_counted_once(self, fetch):
        fetch.return_value = ([job(id=1), job(id=2)], 2)
        vacancies, stats = JobScraperService().search_jobs(['python'])
        assert len(vacancies) == 2
        assert stats['salva'] == 2
        assert stats['erros_api'] == 0

    @patch('gupy_scraper.services.fetch_all_jobs_from_api')
    def test_inactive_counted_in_stats(self, fetch):
        fetch.return_value = ([job(id=1), job(id=2, jobUrl='https://x&inactive.gupy.io/j')], 2)
        _, stats = JobScraperService().search_jobs(['python'])
        assert stats['vaga_inativa'] == 1 and stats['salva'] == 1

    @patch('gupy_scraper.services.fetch_all_jobs_from_api')
    def test_all_keywords_failing_raises(self, fetch):
        fetch.side_effect = GupyAPIError('down')
        with pytest.raises(GupyAPIError):
            JobScraperService().search_jobs(['a1', 'b2'])

    @patch('gupy_scraper.services.fetch_all_jobs_from_api')
    def test_partial_failure_reported(self, fetch):
        fetch.side_effect = [GupyAPIError('down'), ([job(id=5)], 1)]
        vacancies, stats = JobScraperService().search_jobs(['a1', 'b2'])
        assert len(vacancies) == 1
        assert stats['erros_api'] == 1

    @patch('gupy_scraper.services.fetch_all_jobs_from_api')
    def test_debug_logs_filters_and_summary(self, fetch, caplog):
        fetch.return_value = ([job(id=1)], 1)
        svc = JobScraperService(workplace_types=['remote'], state='Pernambuco')
        with caplog.at_level('DEBUG', logger='gupy_scraper'):
            svc.search_jobs(['python'])
        msgs = [r.getMessage() for r in caplog.records if r.levelname == 'DEBUG']
        assert any("títulos=['python']" in m and "state=Pernambuco" in m for m in msgs)
        assert any(m.startswith('Busca finalizada: 1 vagas válidas') for m in msgs)

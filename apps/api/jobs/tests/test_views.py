"""
Testes para jobs.views
"""
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from jobs.models import Config, Search, Vacancy
from datetime import date
from unittest.mock import patch, MagicMock
from django.utils import timezone
import json

from jobs.views import run_search_task
from gupy_scraper import GupyAPIError


class ConfigViewSetTestCase(TestCase):
    """Testes para ConfigViewSet"""
    
    def setUp(self):
        """Setup para testes"""
        self.client = APIClient()
        self.config_data = {
            'name': 'Busca Python',
            'title_keywords': 'python, django',
            'description_required_keywords': 'react',
            'workplace_types': ['remote'],
            'exclude_keywords': [],
            'state': 'São Paulo',
            'country': 'Brasil',
            'job_types': ['vacancy_type_effective']
        }
    
    def test_create_config(self):
        """Testa criação de configuração"""
        response = self.client.post('/api/configs/', self.config_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('id', response.data)
    
    def test_list_configs(self):
        """Testa listagem de configurações"""
        Config.objects.create(**self.config_data)
        response = self.client.get('/api/configs/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_get_latest_config(self):
        """Testa obtenção da última configuração"""
        config = Config.objects.create(**self.config_data)
        response = self.client.get('/api/configs/latest/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], config.id)
    
    def test_get_latest_config_not_found(self):
        """Testa quando não há configurações"""
        response = self.client.get('/api/configs/latest/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
    
    def test_delete_config(self):
        """Testa exclusão de configuração"""
        config = Config.objects.create(**self.config_data)
        response = self.client.delete(f'/api/configs/{config.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Config.objects.filter(id=config.id).exists())


class SearchViewSetTestCase(TestCase):
    """Testes para SearchViewSet"""
    
    def setUp(self):
        """Setup para testes"""
        self.client = APIClient()
        self.config = Config.objects.create(
            name='Busca Python',
            title_keywords='python',
            description_required_keywords='django',
            workplace_types=['remote'],
            exclude_keywords=[]
        )
    
    @patch('jobs.views.threading.Thread')
    def test_create_search(self, mock_thread):
        """Testa criação de busca"""
        response = self.client.post('/api/searches/', {'config': self.config.id}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('id', response.data)
        self.assertEqual(response.data['status'], 'pending')
        mock_thread.return_value.start.assert_called_once()
    
    def test_search_is_immutable(self):
        """PUT/PATCH/DELETE em buscas não são permitidos"""
        search = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        url = f'/api/searches/{search.id}/'
        self.assertEqual(self.client.patch(url, {}, format='json').status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.put(url, {}, format='json').status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_get_search_status(self):
        """Testa obtenção de status de busca"""
        search = Search.objects.create(
            config=self.config,
            config_snapshot={},
            status='running'
        )
        response = self.client.get(f'/api/searches/{search.id}/status/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'running')


class VacancyViewSetTestCase(TestCase):
    """Testes para VacancyViewSet"""
    
    def setUp(self):
        """Setup para testes"""
        self.client = APIClient()
        self.config = Config.objects.create(
            name='Busca Python',
            title_keywords='python',
            description_required_keywords='django',
            workplace_types=['remote'],
            exclude_keywords=[]
        )
        self.search = Search.objects.create(
            config=self.config,
            config_snapshot={},
            status='completed'
        )
        self.vacancy = Vacancy.objects.create(
            job_id='test-123',
            name='Python Developer',
            description='Python developer position',
            career_page_name='Test Company',
            type='CLT',
            published_date=timezone.now(),
            workplace_types=['remote'],
            city='São Paulo',
            state='SP',
            country='Brasil',
            job_url='https://example.com/job/123'
        )
        self.vacancy.searches.add(self.search)
    
    def test_list_vacancies(self):
        """Testa listagem de vagas"""
        response = self.client.get('/api/vacancies/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_list_vacancies_with_search_id(self):
        """Testa listagem filtrada por search_id"""
        response = self.client.get(f'/api/vacancies/?search_id={self.search.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
    
    def test_mark_vacancy_viewed(self):
        """Testa marcar vaga como vista"""
        response = self.client.post(f'/api/vacancies/{self.vacancy.id}/view/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.vacancy.refresh_from_db()
        self.assertIsNotNone(self.vacancy.viewed_at)
    
    def test_delete_vacancy(self):
        """Testa soft delete de vaga"""
        response = self.client.post(f'/api/vacancies/{self.vacancy.id}/delete/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.vacancy.refresh_from_db()
        self.assertIsNotNone(self.vacancy.deleted_at)
    
    def test_get_unviewed_urls(self):
        """Testa obtenção de URLs não vistas"""
        response = self.client.get(f'/api/vacancies/open-all-unviewed/?search_id={self.search.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('urls', response.data)
        self.assertIn('count', response.data)
    
    def test_create_vacancy_not_allowed(self):
        """Testa que criação de vaga não é permitida via API"""
        response = self.client.post('/api/vacancies/', {}, format='json')
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)



class RunSearchTaskTestCase(TestCase):
    """Testes para run_search_task (sem rede)"""

    def setUp(self):
        self.config = Config.objects.create(
            name='Busca', title_keywords='ruby', description_required_keywords='',
            workplace_types=[], exclude_keywords=[]
        )
        self.snapshot = {
            'title_keywords': 'python, django',
            'description_required_keywords': '',
            'workplace_types': [], 'exclude_keywords': [], 'job_types': [],
        }
        self.search = Search.objects.create(config=self.config, config_snapshot=self.snapshot)

    def _vacancy(self, job_id):
        return {
            'job_id': job_id, 'company_id': '', 'name': 'Dev', 'description': 'd',
            'career_page_name': 'Empresa', 'type': 'vacancy_type_effective',
            'published_date': timezone.now(), 'workplace_types': ['remote'],
            'city': '', 'state': '', 'country': '', 'job_url': f'https://x.gupy.io/job/{job_id}',
        }

    @patch('jobs.views.JobScraperService')
    def test_success_saves_vacancies_and_uses_snapshot_keywords(self, mock_service):
        instance = mock_service.return_value
        instance.search_jobs.return_value = ([self._vacancy('1'), self._vacancy('2')], {'erros_api': 0})
        run_search_task(self.search.id)
        self.search.refresh_from_db()
        self.assertEqual(self.search.status, 'completed')
        self.assertEqual(Vacancy.objects.count(), 2)
        self.assertEqual(self.search.vacancies.count(), 2)
        self.assertEqual(sorted(instance.search_jobs.call_args.args[0]), ['django', 'python'])  # snapshot, não a config viva ('ruby')

    @patch('jobs.views.JobScraperService')
    def test_debug_log_shows_search_filters(self, mock_service):
        mock_service.return_value.search_jobs.return_value = ([], {'erros_api': 0})
        with self.assertLogs('jobs.views', level='DEBUG') as logs:
            run_search_task(self.search.id)
        debug = [line for line in logs.output if line.startswith('DEBUG:')]
        self.assertTrue(any(f'Search {self.search.id}: config_id={self.config.id}' in line for line in debug))

    @patch('jobs.views.JobScraperService')
    def test_api_error_marks_search_as_error(self, mock_service):
        mock_service.return_value.search_jobs.side_effect = GupyAPIError('Todas as buscas falharam')
        run_search_task(self.search.id)
        self.search.refresh_from_db()
        self.assertEqual(self.search.status, 'error')
        self.assertIn('Todas as buscas falharam', self.search.error_message)

    @patch('jobs.views.JobScraperService')
    def test_partial_failure_completes_with_warning(self, mock_service):
        mock_service.return_value.search_jobs.return_value = ([self._vacancy('1')], {'erros_api': 1})
        run_search_task(self.search.id)
        self.search.refresh_from_db()
        self.assertEqual(self.search.status, 'completed')
        self.assertIn('1 palavra', self.search.error_message)

    @patch('jobs.views.JobScraperService')
    def test_concurrent_search_creating_same_vacancy(self, mock_service):
        """Outra busca grava a vaga entre o get e o create do get_or_create:
        o próprio get_or_create recupera a vaga e a busca não quebra."""
        from django.db.models.query import QuerySet
        mock_service.return_value.search_jobs.return_value = ([self._vacancy('1')], {'erros_api': 0})
        existing = Vacancy.objects.create(**{**self._vacancy('1'), 'name': 'Gravada por outra busca'})
        real_get = QuerySet.get
        calls = {'n': 0}

        def racy_get(qs, *args, **kwargs):
            if qs.model is Vacancy and kwargs.get('job_id') == '1':
                calls['n'] += 1
                if calls['n'] == 1:
                    raise Vacancy.DoesNotExist
            return real_get(qs, *args, **kwargs)

        with patch.object(QuerySet, 'get', racy_get):
            run_search_task(self.search.id)
        self.search.refresh_from_db()
        self.assertEqual(self.search.status, 'completed')
        self.assertEqual(calls['n'], 2)
        self.assertEqual(Vacancy.objects.count(), 1)
        self.assertEqual(list(self.search.vacancies.all()), [existing])

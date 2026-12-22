"""
Testes da nota de aderência e dos filtros novos na listagem de vagas
"""
from datetime import datetime, timezone
from unittest.mock import patch

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from jobs.models import Config, Search, SearchVacancy, Vacancy
from jobs.ranking import score_vacancy


def make_vacancy(job_id, name, description, published_day, job_type='vacancy_type_effective'):
    return Vacancy.objects.create(
        job_id=job_id,
        name=name,
        description=description,
        career_page_name='Empresa Exemplo',
        type=job_type,
        published_date=datetime(2026, 12, published_day, tzinfo=timezone.utc),
        workplace_types=['remote'],
        job_url=f'https://exemplo.gupy.io/jobs/{job_id}',
    )


class VacancyRankingTestCase(TestCase):

    def setUp(self):
        self.client = APIClient()
        self.config = Config.objects.create(
            name='Tech Lead',
            title_keywords='tech lead',
            preferred_keywords=['react', 'node', 'typescript'],
            penalty_keywords=['java'],
        )
        self.search = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        # a mais recente é a que menos combina, para provar que a ordenação muda
        self.java = make_vacancy('1', 'Tech Lead Java', 'Java e Spring', 20)
        self.half = make_vacancy('2', 'Tech Lead', 'React e Python', 15, job_type='vacancy_legal_entity')
        self.full = make_vacancy('3', 'Tech Lead Fullstack', 'React, Node e TypeScript', 10)
        for vacancy in (self.java, self.half, self.full):
            SearchVacancy.objects.create(search=self.search, vacancy=vacancy)

    def get(self, **params):
        response = self.client.get('/api/vacancies/', {'search_id': self.search.id, **params})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data['results']

    def test_listagem_traz_nota_e_termos(self):
        results = {r['job_id']: r for r in self.get()}
        self.assertEqual(results['3']['score'], 100)
        self.assertEqual(results['3']['matched_keywords'], ['react', 'node', 'typescript'])
        self.assertEqual(results['2']['score'], 33)
        self.assertEqual(results['1']['score'], 0)
        self.assertEqual(results['1']['penalized_keywords'], ['java'])

    def test_ordem_padrao_continua_por_data(self):
        self.assertEqual([r['job_id'] for r in self.get()], ['1', '2', '3'])

    def test_ordering_score(self):
        self.assertEqual([r['job_id'] for r in self.get(ordering='score')], ['3', '2', '1'])

    def test_empate_mantem_mais_recente_primeiro(self):
        other = make_vacancy('4', 'Tech Lead', 'React, Node e TypeScript', 12)
        SearchVacancy.objects.create(search=self.search, vacancy=other)
        self.assertEqual([r['job_id'] for r in self.get(ordering='score')], ['4', '3', '2', '1'])

    def test_min_score(self):
        self.assertEqual([r['job_id'] for r in self.get(min_score=30, ordering='score')], ['3', '2'])

    def test_min_score_invalido(self):
        response = self.client.get('/api/vacancies/', {'search_id': self.search.id, 'min_score': 'alto'})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_filtro_por_tipo(self):
        results = self.get(type='vacancy_legal_entity')
        self.assertEqual([r['job_id'] for r in results], ['2'])
        self.assertEqual(results[0]['type'], 'vacancy_legal_entity')
        self.assertEqual(results[0]['type_display'], 'Pessoa Jurídica')

    def test_mudar_config_reordena_sem_nova_busca(self):
        self.config.preferred_keywords = ['java']
        self.config.penalty_keywords = []
        self.config.save()
        self.assertEqual(self.get(ordering='score')[0]['job_id'], '1')

    def test_config_sem_termos_devolve_score_none(self):
        self.config.preferred_keywords = []
        self.config.penalty_keywords = []
        self.config.save()
        results = self.get(ordering='score', min_score=50)
        self.assertEqual([r['job_id'] for r in results], ['1', '2', '3'])
        self.assertTrue(all(r['score'] is None for r in results))

    def test_sem_search_id_nao_ranqueia(self):
        response = self.client.get('/api/vacancies/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(all(r['score'] is None for r in response.data['results']))

    def test_ignora_vagas_excluidas(self):
        self.full.deleted_at = datetime(2026, 12, 21, tzinfo=timezone.utc)
        self.full.save()
        self.assertEqual([r['job_id'] for r in self.get(ordering='score')], ['2', '1'])


class ConfigRankingFieldsTestCase(TestCase):

    def setUp(self):
        self.client = APIClient()

    def test_cria_config_com_termos_em_texto(self):
        response = self.client.post('/api/configs/', {
            'name': 'Tech Lead',
            'title_keywords': 'tech lead',
            'preferred_keywords': 'react, node',
            'penalty_keywords': ['java', ' '],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sorted(response.data['preferred_keywords']), ['node', 'react'])
        self.assertEqual(response.data['penalty_keywords'], ['java'])

    def test_rejeita_termos_que_nao_sao_texto(self):
        response = self.client.post('/api/configs/', {
            'name': 'Tech Lead',
            'title_keywords': 'tech lead',
            'preferred_keywords': [1, 2],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_campos_opcionais(self):
        response = self.client.post('/api/configs/', {'name': 'X', 'title_keywords': 'y'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['preferred_keywords'], [])
        self.assertEqual(response.data['penalty_keywords'], [])

    def test_snapshot_nao_guarda_os_termos(self):
        # a nota usa a config atual; guardar no snapshot daria a entender que ela fica congelada
        config = Config.objects.create(
            name='Tech Lead', title_keywords='tech lead',
            preferred_keywords=['react'], penalty_keywords=['php'],
        )
        # não dispara a busca de verdade na Gupy
        with patch('jobs.views.threading.Thread'):
            response = self.client.post('/api/searches/', {'config': config.id}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        search = Search.objects.get(id=response.data['id'])
        self.assertNotIn('preferred_keywords', search.config_snapshot)
        self.assertNotIn('penalty_keywords', search.config_snapshot)


class VacancyPaginationOrderTestCase(TestCase):
    """Vagas com a mesma data não podem repetir nem sumir entre páginas"""

    def setUp(self):
        self.client = APIClient()
        self.config = Config.objects.create(
            name='Tech Lead', title_keywords='tech lead', preferred_keywords=['react'],
        )
        self.search = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        # todas no mesmo instante e com a mesma nota: só o id desempata
        self.vacancies = [make_vacancy(str(i), 'Tech Lead', 'React', 10) for i in range(1, 8)]
        for vacancy in self.vacancies:
            SearchVacancy.objects.create(search=self.search, vacancy=vacancy)
        self.expected = [v.job_id for v in sorted(self.vacancies, key=lambda v: v.id, reverse=True)]

    def collect(self, **params):
        job_ids, page = [], 1
        with patch('rest_framework.pagination.PageNumberPagination.page_size', 3):
            while True:
                response = self.client.get('/api/vacancies/', {'search_id': self.search.id, 'page': page, **params})
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                job_ids += [r['job_id'] for r in response.data['results']]
                if not response.data['next']:
                    return job_ids
                page += 1

    def test_empates_de_data_desempatados_por_id(self):
        self.assertEqual(self.collect(), self.expected)

    def test_empates_de_nota_desempatados_por_id(self):
        self.assertEqual(self.collect(ordering='score'), self.expected)
        self.assertEqual(self.collect(ordering='score', min_score=0), self.expected)

    def test_ordem_por_data_calcula_nota_so_da_pagina(self):
        with patch('jobs.views.score_vacancy', wraps=score_vacancy) as spy:
            with patch('rest_framework.pagination.PageNumberPagination.page_size', 3):
                response = self.client.get('/api/vacancies/', {'search_id': self.search.id})
        self.assertEqual(len(response.data['results']), 3)
        self.assertTrue(all(r['score'] == 100 for r in response.data['results']))
        self.assertEqual(spy.call_count, 3)

    def test_ordem_por_nota_calcula_nota_de_todas(self):
        with patch('jobs.views.score_vacancy', wraps=score_vacancy) as spy:
            with patch('rest_framework.pagination.PageNumberPagination.page_size', 3):
                self.client.get('/api/vacancies/', {'search_id': self.search.id, 'ordering': 'score'})
        self.assertEqual(spy.call_count, 7)

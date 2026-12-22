"""
Testes do comando export_apply_queue e do módulo jobs.apply_queue
"""
import json
import tempfile
from datetime import datetime, timezone
from io import StringIO
from pathlib import Path
from unittest import skipUnless

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from django.utils import timezone as dj_timezone

from jobs.apply_queue import QUEUE_VERSION, regime_from_type
from jobs.models import Config, Search, SearchVacancy, Vacancy

EXAMPLE_PATH = (
    Path(__file__).resolve().parents[4]
    / '.claude/skills/gupy-apply/references/apply-queue.example.json'
)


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


def link(search, vacancy):
    SearchVacancy.objects.create(search=search, vacancy=vacancy)
    return vacancy


def run(*args):
    out, err = StringIO(), StringIO()
    call_command('export_apply_queue', *args, stdout=out, stderr=err)
    return out.getvalue(), err.getvalue()


class RegimeTestCase(TestCase):

    def test_regime_from_type(self):
        self.assertEqual(regime_from_type('vacancy_type_effective'), 'clt')
        self.assertEqual(regime_from_type('vacancy_legal_entity'), 'pj')
        self.assertEqual(regime_from_type(''), 'desconhecido')
        self.assertEqual(regime_from_type(None), 'desconhecido')
        self.assertEqual(regime_from_type('vacancy_type_internship'), 'outro')


class ExportApplyQueueTestCase(TestCase):

    def setUp(self):
        self.config = Config.objects.create(
            name='Busca de exemplo',
            title_keywords='analista',
            preferred_keywords=['excel', 'sap'],
            penalty_keywords=['plantão'],
        )
        self.search = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        self.high = link(self.search, make_vacancy('1', 'Analista A', 'Usa excel e sap', 10))
        self.low = link(self.search, make_vacancy('2', 'Analista B', 'Usa excel, com plantão', 20))
        self.mid = link(self.search, make_vacancy('3', 'Analista C', 'Usa excel', 15, 'vacancy_legal_entity'))

    def export(self, *args):
        out, _ = run('--search-id', str(self.search.id), *args)
        return json.loads(out)

    def test_formato_basico(self):
        queue = self.export()
        self.assertEqual(queue['version'], QUEUE_VERSION)
        self.assertEqual(queue['version'], 1)
        self.assertEqual(queue['source']['search_id'], self.search.id)
        self.assertEqual(queue['source']['config_name'], 'Busca de exemplo')
        self.assertNotIn('options', queue)
        for job in queue['jobs']:
            for key in ('job_url', 'name', 'company', 'regime', 'score', 'selected_by_user'):
                self.assertIn(key, job)
        regimes = {j['name']: j['regime'] for j in queue['jobs']}
        self.assertEqual(regimes['Analista A'], 'clt')
        self.assertEqual(regimes['Analista C'], 'pj')

    def test_ordena_por_nota_e_empate_por_data(self):
        queue = self.export()
        self.assertEqual(queue['source']['ordering'], 'score')
        self.assertEqual([j['name'] for j in queue['jobs']], ['Analista A', 'Analista C', 'Analista B'])
        # empate de nota: a mais recente vem primeiro
        link(self.search, make_vacancy('4', 'Analista D', 'Usa excel', 25))
        names = [j['name'] for j in self.export()['jobs']]
        self.assertEqual(names, ['Analista A', 'Analista D', 'Analista C', 'Analista B'])

    def test_min_score_corta_nota_baixa(self):
        queue = self.export('--min-score', '50')
        names = [j['name'] for j in queue['jobs']]
        self.assertNotIn('Analista B', names)
        self.assertIn('Analista A', names)
        self.assertEqual(queue['source']['min_score'], 50)

    def test_ids_exporta_so_selecionadas_e_ignora_min_score(self):
        out, err = run('--search-id', str(self.search.id), '--ids', f'{self.low.id},{self.mid.id}', '--min-score', '90')
        queue = json.loads(out)
        self.assertEqual({j['name'] for j in queue['jobs']}, {'Analista B', 'Analista C'})
        self.assertTrue(all(j['selected_by_user'] for j in queue['jobs']))
        self.assertIn('nota mínima', err)

    def test_ids_fora_da_busca_geram_aviso(self):
        outra = Vacancy.objects.get(job_id='1')
        outra_busca = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        estranha = link(outra_busca, make_vacancy('9', 'Analista Z', 'excel', 12))
        out, err = run('--search-id', str(self.search.id), '--ids', f'{outra.id},{estranha.id}')
        queue = json.loads(out)
        self.assertEqual([j['name'] for j in queue['jobs']], ['Analista A'])
        self.assertIn(str(estranha.id), err)

    def test_excluida_e_outra_busca_nao_aparecem(self):
        self.high.deleted_at = dj_timezone.now()
        self.high.save()
        outra_busca = Search.objects.create(config=self.config, config_snapshot={}, status='completed')
        link(outra_busca, make_vacancy('9', 'Analista Z', 'excel', 12))
        names = [j['name'] for j in self.export()['jobs']]
        self.assertNotIn('Analista A', names)
        self.assertNotIn('Analista Z', names)

    def test_config_sem_termos_nota_none_e_ordem_por_data(self):
        self.config.preferred_keywords = []
        self.config.penalty_keywords = []
        self.config.save()
        queue = self.export()
        self.assertTrue(all(j['score'] is None for j in queue['jobs']))
        self.assertEqual(queue['source']['ordering'], 'date')
        self.assertEqual([j['name'] for j in queue['jobs']], ['Analista B', 'Analista C', 'Analista A'])
        # nota None não é cortada por --min-score
        self.assertEqual(len(self.export('--min-score', '80')['jobs']), 3)

    def test_erros(self):
        with self.assertRaises(CommandError):
            run('--search-id', '99999')
        with self.assertRaises(CommandError) as ctx:
            run('--search-id', str(self.search.id), '--ids', '1,abc')
        self.assertIn('abc', str(ctx.exception))
        for args in (('--limit', '0'), ('--limit', '-1'), ('--min-score', '-1'), ('--min-score', '101')):
            with self.assertRaises(CommandError):
                run('--search-id', str(self.search.id), *args)

    def test_ids_com_vaga_excluida_gera_aviso(self):
        self.mid.deleted_at = dj_timezone.now()
        self.mid.save()
        out, err = run('--search-id', str(self.search.id), '--ids', f'{self.high.id},{self.mid.id}')
        self.assertEqual([j['name'] for j in json.loads(out)['jobs']], ['Analista A'])
        self.assertIn(str(self.mid.id), err)

    def test_output_cria_pastas_e_grava_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'sub' / 'pasta' / 'apply-queue.json'
            out, err = run('--search-id', str(self.search.id), '--output', str(target))
            self.assertEqual(out, '')
            self.assertIn('3 vaga(s)', err)
            data = json.loads(target.read_text(encoding='utf-8'))
            self.assertEqual(len(data['jobs']), 3)

    def test_no_description_limit_e_review(self):
        queue = self.export()
        self.assertTrue(all('description' in j for j in queue['jobs']))
        queue = self.export('--no-description', '--limit', '1', '--review', 'nao')
        self.assertEqual(len(queue['jobs']), 1)
        self.assertNotIn('description', queue['jobs'][0])
        self.assertIs(queue['options']['review_before_submit'], False)
        self.assertIs(self.export('--review', 'sim')['options']['review_before_submit'], True)

    @skipUnless(EXAMPLE_PATH.exists(), 'exemplo da skill não está montado (Docker só monta apps/api)')
    def test_contrato_com_o_exemplo_da_skill(self):
        example = json.loads(EXAMPLE_PATH.read_text(encoding='utf-8'))
        queue = self.export('--review', 'sim')
        self.assertTrue(set(example) <= set(queue))
        self.assertTrue(set(example['source']) <= set(queue['source']))
        for job in example['jobs']:
            for generated in queue['jobs']:
                self.assertTrue(set(job) <= set(generated), set(job) - set(generated))

    def test_campos_e_tipos_batem_com_a_tabela_da_skill(self):
        # tabela de references/apply-queue.md: campo -> tipos aceitos (None = campo opcional vazio)
        str_or_none = (str, type(None))
        job_fields = {
            'job_url': (str,), 'name': (str,), 'vacancy_id': (int,), 'job_id': str_or_none,
            'company': str_or_none, 'type': str_or_none, 'regime': (str,), 'workplace_types': (list,),
            'city': str_or_none, 'state': str_or_none, 'country': str_or_none,
            'published_date': str_or_none, 'score': (int, type(None)), 'matched_keywords': (list,),
            'penalized_keywords': (list,), 'selected_by_user': (bool,), 'description': str_or_none,
        }
        queue = self.export('--review', 'sim')
        self.assertEqual(set(queue), {'version', 'generated_at', 'source', 'options', 'jobs'})
        self.assertEqual(
            set(queue['source']), {'tool', 'search_id', 'config_name', 'min_score', 'ordering'}
        )
        self.assertIn(queue['source']['ordering'], ('score', 'date'))
        for job in queue['jobs']:
            self.assertEqual(set(job) - set(job_fields), set())
            for key, value in job.items():
                self.assertIsInstance(value, job_fields[key], key)
            self.assertIn(job['regime'], ('clt', 'pj', 'outro', 'desconhecido'))
            self.assertTrue(job['score'] is None or 0 <= job['score'] <= 100)

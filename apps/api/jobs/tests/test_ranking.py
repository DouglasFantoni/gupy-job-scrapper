"""
Testes para jobs.ranking
"""
from django.test import SimpleTestCase

from jobs.ranking import PENALTY_PER_TERM, score_vacancy


class ScoreVacancyTestCase(SimpleTestCase):

    def test_sem_termos_retorna_score_none(self):
        result = score_vacancy('Tech Lead', 'React e Node', [], [])
        self.assertIsNone(result['score'])
        self.assertEqual(result['matched_keywords'], [])
        self.assertEqual(result['penalized_keywords'], [])

    def test_todos_os_termos_preferidos_dao_100(self):
        result = score_vacancy('Tech Lead', 'Stack: React, Node.js e TypeScript', ['react', 'node.js', 'typescript'])
        self.assertEqual(result['score'], 100)
        self.assertEqual(result['matched_keywords'], ['react', 'node.js', 'typescript'])

    def test_nota_proporcional_aos_termos_achados(self):
        result = score_vacancy('Tech Lead', 'Trabalhamos com React', ['react', 'node', 'aws'])
        self.assertEqual(result['score'], 33)
        self.assertEqual(result['matched_keywords'], ['react'])

    def test_titulo_tambem_conta(self):
        result = score_vacancy('Tech Lead Python', 'Descrição genérica', ['python'])
        self.assertEqual(result['score'], 100)

    def test_ignora_maiusculas(self):
        result = score_vacancy('TECH LEAD', 'Experiência com REACT', ['React'])
        self.assertEqual(result['score'], 100)

    def test_nao_casa_pedaco_de_palavra(self):
        result = score_vacancy('Tech Lead', 'Experiência com JavaScript', ['java'])
        self.assertEqual(result['score'], 0)

    def test_termos_com_simbolo(self):
        result = score_vacancy('Tech Lead', 'Backend em C# e .NET', ['c#', '.net', 'c++'])
        self.assertEqual(result['matched_keywords'], ['c#', '.net'])
        self.assertEqual(result['score'], 67)

    def test_penalidade_tira_pontos(self):
        result = score_vacancy('Tech Lead', 'React e Java', ['react'], ['java'])
        self.assertEqual(result['score'], 100 - PENALTY_PER_TERM)
        self.assertEqual(result['penalized_keywords'], ['java'])

    def test_so_penalidade_parte_de_100(self):
        self.assertEqual(score_vacancy('Tech Lead', 'Vaga presencial', [], ['presencial'])['score'], 100 - PENALTY_PER_TERM)
        self.assertEqual(score_vacancy('Tech Lead', 'Vaga remota', [], ['presencial'])['score'], 100)

    def test_nota_nao_fica_negativa(self):
        result = score_vacancy('Tech Lead', 'php java ruby go', ['react'], ['php', 'java', 'ruby', 'go'])
        self.assertEqual(result['score'], 0)

    def test_termos_vazios_e_repetidos_sao_ignorados(self):
        result = score_vacancy('Tech Lead', 'React', ['react', ' ', 'React', ''])
        self.assertEqual(result['score'], 100)
        self.assertEqual(result['matched_keywords'], ['react'])

    def test_meio_ponto_arredonda_para_cima(self):
        terms = [f't{i}' for i in range(8)]
        self.assertEqual(score_vacancy('', 't0', terms)['score'], 13)
        self.assertEqual(score_vacancy('', 't0 t1 t2', terms)['score'], 38)

    def test_descricao_vazia(self):
        result = score_vacancy('', None, ['react'])
        self.assertEqual(result['score'], 0)

# Ranking de aderência e execução sem Docker

## Problema

Uma busca por "tech lead" traz centenas de vagas e a lista sai só por data. Para achar
as que combinam com a stack é preciso abrir uma por uma. Os filtros atuais (palavras
obrigatórias e termos de exclusão) são tudo ou nada: ou a vaga some, ou entra igual às outras.

Além disso, o README só explica como rodar com Docker, e há máquinas (WSL sem daemon,
por exemplo) onde isso não dá.

## O que muda

1. **Config** ganha dois campos opcionais:
   - `preferred_keywords`: stack desejada (ex.: `react, node, typescript`). Cada termo
     achado no título ou na descrição sobe a nota.
   - `penalty_keywords`: termos que derrubam a nota sem excluir a vaga (ex.: `java, php,
     presencial`).
   A nota usa a config atual (não o snapshot), então os termos não vão para o `config_snapshot`.
2. **`jobs/ranking.py`**: função pura `score_vacancy(title, description, preferred, penalty)`
   que devolve nota de 0 a 100 e os termos que bateram. Reaproveita o
   `build_keyword_pattern` do scraper (lida com `C#`, `.NET`, `Node.js`).
   - nota = 100 x termos preferidos achados / total de termos preferidos (100 se a lista
     estiver vazia), menos 20 por termo de penalidade achado, limitada entre 0 e 100.
   - sem nenhum termo configurado a nota é `null` (não há o que ranquear).
3. **`GET /api/vacancies/?search_id=X`** passa a devolver `score`, `matched_keywords`,
   `penalized_keywords`, `type` e `type_display` (o tipo de vaga já aparecia na tabela,
   mas o serializer de listagem não mandava o campo, então ficava sempre "N/A").
   Novos parâmetros opcionais: `ordering=score`, `min_score=N` e `type=a,b` (regime).
4. **Frontend**: campos novos no formulário, coluna "Aderência" na tabela e seletor
   "Ordenar por aderência / mais recentes" (ordenação no cliente, sobre o que já veio).
5. **README**: seção "Rodando sem Docker" (venv + pnpm) e como rodar os testes.

## Fora do escopo

- Faixa salarial: a API pública da Gupy não expõe salário, então não há o que filtrar.
- Correção do endpoint da Gupy: entrou no #6.
- Qualquer automação de candidatura ou integração com perfil.

## Testes

- `jobs/tests/test_ranking.py`: nota, maiúsculas, termos com símbolo, penalidade.
- `jobs/tests/test_vacancy_ranking.py`: campos novos na listagem, `ordering`, `min_score`,
  `type`, validação dos campos novos.
- Jest: `sortVacancies` e `formatScore` em `lib/utils.ts`.

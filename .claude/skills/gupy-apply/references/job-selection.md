# Seleção e prioridade de vagas

Filtre antes de candidatar. Na rodada de teste, quase metade das vagas enviadas tinha termos
fora do que a pessoa queria ou exigia presença em outra cidade: foi esforço perdido.

## Entrada

A fila segue o formato de `apply-queue.md`. Cada vaga tem pelo menos `job_url` e `name`, e pode
trazer `company`, `type`, `regime`, `workplace_types`, `city`, `state`, `description`, `score`,
`matched_keywords`, `penalized_keywords` e `selected_by_user`.

## Corte (pula e registra o motivo)

1. Já candidatado ou pendente: leia todos os `{{OUTPUT_DIR}}/*/resultados.json` e pule quem
   tiver o mesmo `job_url` com status `applied` ou `needs_review`. Vaga que ficou em
   `ready_to_submit` numa rodada anterior também é pulada, com o motivo "pendente de rodada
   anterior": a pessoa envia na aba ou tira o registro para a skill refazer.
2. Título, só se `{{TARGET_ROLES}}` estiver preenchido: passa o título que contém um dos
   títulos da lista, sem diferenciar maiúscula e acento.
3. Termos: `{{BLOCKER_TERMS}}` na descrição sem nenhum `{{DESIRED_TERMS}}`. Sem as duas
   chaves, o corte não se aplica (a nota da fila já reflete os termos da app).
4. Modelo de trabalho fora de `{{WORKPLACE_OK}}`, ou híbrido ou presencial numa cidade fora de
   `{{HYBRID_CITIES_OK}}`.
5. Idioma da vaga fora de `{{LANGUAGES_OK}}`.
6. Regime fora de `{{REGIMES_OK}}`, quando a chave estiver preenchida.
7. Prazo de inscrição já encerrado.
8. `score` abaixo de `{{MIN_SCORE}}`, quando a nota existir.

Vaga marcada na mão (`selected_by_user: true` na fila) passa pelos cortes de termos (3), modelo
de trabalho (4) e nota (8) com aviso no relatório ("selecionada pelo usuário, aderência
baixa"), em vez de ser pulada. Os outros cortes valem.

## Prioridade (ordem de execução)

1. `score` maior primeiro.
2. Remoto antes de híbrido.
3. Mais termos de `{{DESIRED_TERMS}}` no título.
4. Publicada há menos tempo.
5. Prazo mais perto do fim sobe na fila.

## Saída

Tabela para a pessoa e lista ordenada para os subagentes:

| # | Empresa | Vaga | Regime | Modelo | Nota | Decisão | Motivo |
|---|---|---|---|---|---|---|---|

Regime: `vacancy_type_effective` = `clt`, `vacancy_legal_entity` = `pj`, outro tipo = `outro`,
sem tipo = `desconhecido` (igual ao comando `export_apply_queue`).

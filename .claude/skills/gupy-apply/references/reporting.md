# Relatório, dúvidas e retorno

Tudo vai para `{{OUTPUT_DIR}}/<AAAA-MM-DD>/` (ignorado pelo git).

## Resultado de cada vaga (subagente devolve)

```json
{
  "job_url": "https://exemplo.gupy.io/jobs/123",
  "company": "Empresa Exemplo",
  "title": "<título da vaga>",
  "status": "applied | needs_review | ready_to_submit | skipped | failed",
  "regime": "clt | pj | outro | desconhecido",
  "salary_answer": "R$ X.XXX",
  "skip_reason": "",
  "gupy_application_url": "",
  "tab_url": "",
  "pending_for_user": [],
  "answers": [{"question": "...", "answer": "...", "source": "config:<CHAVE> | perfil | regra | inferida", "free_text": false}],
  "uncertain_answers": [{"question": "...", "answer": "...", "reason": "..."}],
  "accepted_terms": ["Política de privacidade da empresa"],
  "notes": "",
  "ideas": ["melhoria percebida na skill ou no projeto"]
}
```

- `applied`: chegou em "Candidatura finalizada!" e não há dúvida.
- `needs_review`: enviada, mas com pelo menos uma resposta incerta.
- `ready_to_submit`: tudo preenchido e parado na última tela, antes do clique final. É o
  status que todo subagente devolve quando chega ao fim; o orquestrador troca para `applied`
  ou `needs_review` depois de enviar. Se a vaga não for enviada na rodada, a aba fica aberta e o
  relatório lista a vaga no topo, com a URL. Não conta para `TARGET_APPLICATIONS`
  nem para `DAILY_LIMIT` até o envio.
- `tab_url`: URL da aba deixada aberta em `ready_to_submit`.
- `pending_for_user`: o que a pessoa ainda precisa fazer na aba (por exemplo, marcar um termo).
- `answers[].source`: de onde veio a resposta. `config:<CHAVE>`, `perfil`, `regra` (playbook)
  ou `inferida`. `free_text` é `true` nos textos livres, que a revisão mostra por inteiro.
- `skipped`: não enviada por regra (filtro, captcha, teste, vídeo, já candidatado).
- `failed`: não enviada por erro (sessão, página quebrada).

## Arquivos da rodada

- `relatorio.md`: tabela com todas as vagas (empresa, vaga, regime, status, pretensão,
  motivo) e o total por status.
- `DUVIDAS.md`: uma seção por vaga com as `uncertain_answers`, no formato
  "Pergunta / Respondi / Por quê / Sugestão de regra". Uma seção "Faltou resposta" com as
  perguntas obrigatórias que pularam vagas e a chave que resolveria cada uma. No fim, uma
  lista "Decidir para a próxima rodada" sem repetição.
- `MELHORIAS.md`: as `ideas`, agrupadas em "Skill" e "Projeto".
- `resultados.json`: a lista crua dos resultados.

Se o arquivo já existir no dia, acrescente; não sobrescreva.

## Retorno para a API (Fase 1)

Na Fase 0 a skill não chama a API: só grava os arquivos acima. Quando a fila na API existir
(Fase 1), o retorno de status entra aqui, com `curl` pelo Bash, nunca pelo navegador.

## Mensagem final

Curta: totais, a tabela e as 5 dúvidas mais importantes. Caminhos dos arquivos no fim.

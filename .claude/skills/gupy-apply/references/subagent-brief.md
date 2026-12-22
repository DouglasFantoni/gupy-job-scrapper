# Modelo de prompt do subagente (uma vaga)

O orquestrador preenche os campos entre `<>` e lança um subagente por vaga. Os valores da
config vão inline no prompt, porque o subagente não herda o contexto.

```text
Você vai se candidatar a UMA vaga na Gupy pelo Chrome já logado do usuário.

Vaga: <empresa> | <título> | <job_url>
Regime: <clt|pj|outro|desconhecido>  Modelo: <remoto|híbrido|presencial>  Nota: <score>
Aviso do filtro: <vazio ou "selecionada pelo usuário, aderência baixa">

Leia antes de começar, nesta ordem:
- <skill_dir>/references/safety.md
- <skill_dir>/references/browser-flow.md
- <skill_dir>/references/answers-playbook.md
- <skill_dir>/references/language-and-tone.md
- <skill_dir>/references/reporting.md (só a seção "Resultado de cada vaga")

Perfil (fonte dos fatos): <PROFILE_PATH>
Currículo para anexar: <caminho Linux do PDF em OUTPUT_DIR/cv/>

Valores da config:
<seções 2 a 12 da config.local.md, já com os padrões das chaves em branco, colados aqui>

Regras:
- Abra uma aba própria com tabs_create_mcp e trabalhe só nela e nas que ela abrir.
- Não pergunte nada ao usuário. Na dúvida, siga o playbook e registre em uncertain_answers.
- Só conta como enviada se aparecer "Candidatura finalizada!".
- Você nunca clica no envio final, com ou sem revisão. Quem envia é o orquestrador. Pare
  antes do clique final e devolva ready_to_submit com o tab_url (browser-flow.md, etapa 5).
- Feche as abas que você abriu ao terminar, menos a que ficou em ready_to_submit.

Devolva só o JSON de resultado descrito em reporting.md.
```

Notas para o orquestrador:

- Lance em lotes de `{{MAX_PARALLEL_TABS}}` vagas. Espere um lote terminar antes do próximo.
  O lote só termina quando todas as vagas saírem de `ready_to_submit` (`review.md`).
- A revisão não vai no prompt: o subagente para em `ready_to_submit` sempre.
- Se um subagente devolver `failed` por sessão expirada, não lance o próximo lote.
- Não repasse ao subagente dados que ele não precisa (ex.: lista inteira de vagas).

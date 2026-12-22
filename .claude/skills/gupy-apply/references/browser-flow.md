# Fluxo no navegador (Gupy)

Mapeado numa rodada real de candidaturas em dezembro de 2026. Se a tela mudar, atualize
aqui e só aqui.

Ferramentas: `mcp__claude-in-chrome__*`. Use a interface (clicar, digitar, `form_input`).
Não rode `fetch` nem scripts de rede na página: o classificador de segurança bloqueia e isso
parece bot.

## 0. Aba própria

- `tabs_context_mcp` para ver o que já existe; `tabs_create_mcp` para abrir a sua.
- Trabalhe só na sua aba e na que ela abrir. Não feche aba de outro subagente.

## 1. Abrir a vaga

- `navigate` para a `job_url` (formato `https://<empresa>.gupy.io/jobs/<id>`).
- Sem a URL, busque no portal `https://portal.gupy.io/job-search/term=<termo>` com termo
  curto (só o título, sem empresa) e filtre pela empresa na lista. Título + empresa costuma
  voltar vazio.
- `get_page_text` para ler a descrição. Confira regime (Efetivo = CLT, Pessoa jurídica = PJ),
  modelo (remoto, híbrido, presencial), cidade e prazo. Se algo contradiz o filtro
  (`job-selection.md`), pule e reporte.

## 2. Candidatar-se

- Clique em "Candidatar-se". Em geral abre uma aba nova: troque para ela.
- Se aparecer "Você já se candidatou" ou "Ver candidatura", marque `skipped` com motivo
  "já candidatado".
- Se cair em login, pare a vaga com `failed` "sessão expirada" e avise o orquestrador.

## 3. Etapas

A ordem varia, mas as telas são estas:

1. **Confirmação de dados / currículo Gupy**: revise e clique em "Continuar".
2. **Dados adicionais**: pretensão, último salário, links, cidade, PcD. Use
   `answers-playbook.md`.
3. **Perguntas da empresa**: radio, select, checkbox e texto livre.
4. **Anexo**: `file_upload` com o PDF em `{{OUTPUT_DIR}}/cv/`. Caminho do Windows falha.
5. **Testes, vídeo, desafio técnico**: não faça. Veja `safety.md`.
   Depois disso, pare na última tela antes do clique que envia ("Finalizar candidatura",
   "Enviar" ou equivalente), com ou sem revisão. Não clique. Deixe a aba aberta e devolva
   `ready_to_submit` com as respostas preenchidas e o `tab_url`. Quem envia é o orquestrador
   (`review.md`).
6. **Modal "Apresente-se"** (orquestrador, depois do clique): finalizar sem personalizar,
   salvo config.
7. **"Candidatura finalizada!"**: é a confirmação. Sem ela, a vaga não conta como enviada.

## Dicas de preenchimento

- Combobox (mês, ano, curso, cidade): digite, espere a lista e clique na
  `option[role=option]`. Texto digitado sem escolher a opção some no blur.
- Campo que não aceita `form_input` (ex.: LinkedIn na candidatura rápida): clique no campo e
  digite com `computer`.
- Antes de "Continuar", `read_page` para achar obrigatórios vazios (asterisco, mensagem de
  erro em vermelho).
- Candidatura rápida: às vezes é uma página só com cadastro e perguntas. Mesmo playbook.
- Depois do envio, guarde a URL da candidatura (`/candidates/applications/<id>`) quando
  aparecer.

## Ritmo

- Espere a página carregar entre cliques; não dispare vários cliques seguidos.
- O envio é do orquestrador, que respeita `{{PAUSE_BETWEEN_SUBMITS_S}}` entre um clique final e
  outro (`review.md`).

## Erros comuns

| Sintoma | O que fazer |
|---|---|
| Botão "Continuar" não habilita | `read_page`, ache o obrigatório vazio, preencha |
| Upload recusado | confira se o caminho é Linux e o arquivo é PDF; tente uma vez de novo |
| Página em branco ou erro 5xx | recarregue uma vez; persistindo, `failed` |
| Redirecionou para login | `failed` "sessão expirada", pare e avise |
| Captcha | pare a vaga, `skipped` "captcha" |

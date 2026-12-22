---
name: gupy-apply
description: Candidata o usuário nas vagas da Gupy selecionadas no gupy-job-scrapper, pelo navegador já logado (Claude in Chrome), com um subagente por vaga em aba própria. Lê a fila do apply-queue.json, filtra por aderência, responde com as regras da config local, mostra o resumo para revisão antes de enviar e registra dúvidas e relatório em arquivos. Use quando pedirem para candidatar, aplicar ou se inscrever nas vagas selecionadas, na fila ou numa lista de vagas Gupy. Não digita senha, não resolve captcha, não faz teste nem vídeo.
---

# gupy-apply

Português, direto. A skill só fala com a pessoa em quatro momentos: no modo guiado, na
confirmação única do modo sem revisão, nos pontos de revisão e nos casos de
`references/safety.md`. No resto, segue sozinha e deixa as dúvidas para o arquivo de dúvidas.

## Arquivos

| Arquivo | Quem lê | Quando |
|---|---|---|
| `config.local.md` | orquestrador | Sempre, primeiro. Sem ele (ou com chave faltando), entre no modo guiado |
| `onboarding/perguntas.md` | orquestrador | Só no modo guiado |
| `config.local.example.md` | orquestrador | Modelo de formato ao gravar o `config.local.md` |
| `references/apply-queue.md` | orquestrador | Ao ler a fila de vagas |
| `references/job-selection.md` | orquestrador | Antes de montar a lista |
| `references/review.md` | orquestrador | Depois de cada lote, para revisar (se ligada) e enviar |
| `references/safety.md` | todos | Antes de abrir o navegador |
| `references/subagent-brief.md` | orquestrador | Para montar o prompt de cada subagente |
| `references/browser-flow.md` | subagente | Antes de abrir a vaga |
| `references/answers-playbook.md` | subagente | A cada pergunta |
| `references/language-and-tone.md` | subagente | Antes de escrever qualquer texto livre |
| `references/reporting.md` | todos | No fim de cada vaga e da rodada |

## Modo guiado

É a única hora em que a skill conversa com o usuário antes de rodar.

1. Sem `config.local.md`: leia `onboarding/perguntas.md` e pergunte uma seção por vez, na
   ordem do arquivo. Com o arquivo existindo mas faltando chave (compare com
   `config.local.example.md`), pergunte só as seções das chaves que faltam.
2. Comece pela seção 1 para ter o `PROFILE_PATH`. Depois, antes de cada seção, leia o perfil
   e mostre as respostas que ele já dá (cidade, links, anos por área, idiomas) para o usuário
   só confirmar ou corrigir. O que o perfil não diz fica como pergunta aberta.
3. Mostre as opções aceitas e diga o que acontece se ficar em branco, como está no
   questionário. Resposta em branco é válida: grave a chave vazia, não invente valor.
4. Grave `config.local.md` nesta pasta, no formato do `config.local.example.md`. Confira com
   `git check-ignore config.local.md` que ele está ignorado antes de escrever qualquer dado.
5. Se o `config.local.md` tiver chave obsoleta, mostre a troca e pergunte o valor da chave
   nova. Não converta sozinho: a pessoa confirma.

   | Antiga | Nova |
   |---|---|
   | `API_URL` | sai por enquanto (volta na Fase 1) |
   | `YEARS_TECH_LEAD`, `YEARS_BACKEND`, `YEARS_FRONTEND`, `YEARS_OTHER` | `EXPERIENCE_YEARS` (lista `área: faixa`) |
   | `TARGET_ROLE` | `TARGET_ROLES` (lista) |
   | `CORE_STACK` | `DESIRED_TERMS` |
   | `BLOCKER_STACK` | `BLOCKER_TERMS` |
   | as duas chaves `CONFIRM_*` (antes de começar, antes de enviar) | `REVIEW_BEFORE_SUBMIT` (`sim` para antes de enviar); a de começar sai e o comportamento passa a depender dela |

6. Avise quantas chaves de declaração ficaram vazias e que cada uma vira vaga pulada quando o
   formulário a exige. Mostre um resumo curto do que foi gravado e só então siga para a
   orquestração.

## Orquestração

1. **Config.** Leia `config.local.md` (ou o recém-gravado pelo modo guiado) e monte os
   valores da rodada:
   - Chave em branco: use o padrão do campo **Em branco** da chave em `onboarding/perguntas.md`
     (leia só as seções das chaves vazias). Chave de declaração sem padrão fica vazia.
   - `PROFILE_PATH` precisa existir e `WORKPLACE_OK` precisa estar preenchido. Sem um dos dois,
     pare e entre no modo guiado para essa chave.
   - Limites: `MAX_PARALLEL_TABS` de 1 a 3, `PAUSE_BETWEEN_SUBMITS_S` no mínimo 30, `MIN_SCORE`
     de 0 a 100. Valor fora disso vira o limite mais próximo, e o resumo da rodada avisa.
   - Revisão da rodada: vale `options.review_before_submit` da fila, se vier; senão
     `REVIEW_BEFORE_SUBMIT`. Só `nao` (ou `false` na fila) desliga; qualquer outro valor,
     inclusive em branco, liga. Se a fila desligar uma revisão que a config deixa ligada, diga
     isso com todas as letras no "ok" do passo 4.
   - Currículos em `C:\...`: converta para `/mnt/c/...` (letra do drive em minúscula, barras
     normais) e copie para `{{OUTPUT_DIR}}/cv/`. Faça o mesmo com `/mnt/c/...`. Os subagentes
     recebem a cópia, porque o upload recusa caminho do Windows.
2. **Pré-voo.** Carregue as ferramentas do Chrome numa chamada só (ToolSearch `select:` com
   `tabs_context_mcp, tabs_create_mcp, tabs_close_mcp, navigate, read_page, find, form_input,
   computer, file_upload, get_page_text`). Numa aba nova, abra
   `https://login.gupy.io/candidates/curriculum`. Se cair na tela de login, pare e peça para
   a pessoa entrar. Não tente logar.
3. **Fila.** Pegue as vagas, nesta ordem:
   - arquivo `{{OUTPUT_DIR}}/apply-queue.json`, no formato de `references/apply-queue.md`;
   - lista colada pela pessoa na conversa.

   A fila na API é Fase 1 e ainda não existe.
4. **Seleção.** Aplique `references/job-selection.md`. Mostre a lista final em tabela
   (empresa, vaga, regime, nota, motivo). Com a revisão da rodada ligada, siga direto para o
   preenchimento, porque nada sai sem aprovação. Desligada, espere um "ok" uma vez antes do
   primeiro envio, porque não haverá outro ponto de parada.
5. **Execução.** Lance um subagente por vaga com o modelo de `references/subagent-brief.md`,
   em lotes de `{{MAX_PARALLEL_TABS}}` vagas, cada uma com aba própria. O subagente nunca
   envia: preenche e para em `ready_to_submit`. O clique final é sempre do orquestrador, um por
   vez, como em `references/review.md` (com revisão, depois da aprovação; sem revisão, direto).
   Assim a pausa e os limites ficam num lugar só.
6. **Retorno.** Junte os resultados e grave relatório e dúvidas como em
   `references/reporting.md`. Na Fase 0 só arquivos.
7. **Parada.** Antes da rodada, some os `applied` e `needs_review` de hoje em
   `{{OUTPUT_DIR}}/<data de hoje>/resultados.json`: eles já contam para `DAILY_LIMIT`. Nunca
   lance um lote maior do que falta para `TARGET_APPLICATIONS` ou `DAILY_LIMIT`. Pare quando
   bater um dos dois ou quando a fila acabar. Feche só as abas que a rodada abriu, menos as que ficaram em `ready_to_submit`.

## Resposta final ao usuário

Curta: quantas enviadas, as que ficaram em `ready_to_submit` (com o `tab_url` de cada aba),
puladas e com falha, a tabela de status, o caminho do relatório e as dúvidas que mais pedem
decisão (no máximo 5).

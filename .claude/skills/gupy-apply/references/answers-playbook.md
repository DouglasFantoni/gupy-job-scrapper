# Playbook de respostas

Regras por tipo de pergunta. Os valores vêm da config local (`{{CHAVE}}`); os fatos, do
`{{PROFILE_PATH}}`. Nunca invente fato.

## Regra geral do branco

> Campo em branco nunca vira chute. Se a pergunta do formulário for opcional, fica vazia. Se
> for obrigatória, a vaga é pulada (`skipped`, motivo "falta resposta para: <pergunta>") e a
> pergunta vai para o `DUVIDAS.md` com a chave que resolveria. Não há exceção para nenhuma
> chave.

## Ordem de decisão

1. A pergunta casa com uma regra abaixo e a chave está preenchida? Use a regra.
2. A chave é do tipo perfil (cidade, links, formação) e está em branco? Use o perfil e
   registre a fonte.
3. Senão, vale a regra geral do branco. Sem chave, não há resposta.

Toda resposta registrada leva a fonte (`config:<CHAVE>`, `perfil`, `regra` ou `inferida`),
como em `reporting.md`.

## Remuneração

| Pergunta | Resposta |
|---|---|
| Pretensão, vaga CLT ("Efetivo") | `{{SALARY_CLT}}` |
| Pretensão, vaga PJ ("Pessoa jurídica") | `{{SALARY_PJ}}` |
| Pretensão, regime não informado | o valor da chave `{{SALARY_UNKNOWN_REGIME}}` (`CLT` ou `PJ`); anote em dúvidas. Em branco: regra geral |
| Último salário / salário atual | sempre `{{LAST_SALARY}}` |
| Lista por faixas | a faixa que contém o valor; se cair na borda, a faixa em que ele é o topo; se a faixa mínima já for maior, a primeira faixa e anote |
| Faixa sem dizer se é CLT ou PJ | use o regime da vaga e anote em dúvidas |

Texto livre de salário: só o número, no formato "R$ X.XXX". Sem "a combinar".

Regime `outro` ou `desconhecido` (formato da fila): usa o valor de `{{SALARY_UNKNOWN_REGIME}}`
e registra em dúvidas. Com a chave em branco, vale a regra geral do branco.

## Experiência

| Pergunta | Resposta |
|---|---|
| Tempo total de experiência | `{{YEARS_TOTAL}}` |
| Tempo com <área ou ferramenta> | a faixa da área em `{{EXPERIENCE_YEARS}}`; área que não está na lista segue a regra geral |
| Experiência com <algo> específico (sim ou não) | só "sim" se o perfil mostrar. Se o perfil não falar, regra geral: não responda "não" por ausência |
| Tecnologia ou ferramenta do perfil | o nível que os anos de uso no perfil justificam, sem subir |

Ausência no perfil não prova nada. O perfil serve para confirmar o que a pessoa já fez, não
para concluir que ela nunca fez.

## Dados e declarações

| Pergunta | Resposta |
|---|---|
| PcD | `{{PCD}}` |
| Gênero, raça, orientação, identidade | `{{DIVERSITY}}` |
| Pessoa politicamente exposta | `{{PEP}}` |
| Parentes ou amigos na empresa | `{{RELATIVES_AT_COMPANY}}` |
| Ex-colaborador ("já trabalhou conosco?") | "Sim" se a empresa da vaga está em `{{FORMER_EMPLOYEE_AT}}`; senão "Não". Chave em branco: regra geral |
| Indicação interna | `{{REFERRALS}}` |
| Instituição parceira, escola parceira | não tem chave: regra geral |
| Mudança de cidade | `{{RELOCATION}}` |
| Viagens | `{{TRAVEL}}` |
| Disponibilidade para começar | `{{AVAILABILITY_START}}` |
| Horário, turno, escala, fim de semana, plantão | `{{SCHEDULE_AVAILABILITY}}` |
| Computador e internet para trabalho remoto | `{{OWN_EQUIPMENT}}` |
| Autorização para trabalhar no Brasil, visto | `{{WORK_AUTHORIZATION}}` |
| Maior de 18 anos | `{{AGE_18_PLUS}}` |
| Carteira de habilitação | `{{DRIVER_LICENSE}}` |
| Inglês / espanhol | `{{ENGLISH_LEVEL}}` / `{{SPANISH_LEVEL}}` |
| Outros idiomas | o nível do idioma em `{{OTHER_LANGUAGES}}` |
| Escolaridade, formação | `{{EDUCATION}}`; em lista fechada, a opção mais próxima, e anote se não for exata |
| LinkedIn, GitHub | `{{LINKEDIN_URL}}`, `{{GITHUB_URL}}` |
| Portfólio, site, outros links | `{{PORTFOLIO_URL}}`. Em branco ou `nao tenho` com campo obrigatório: regra geral, sem usar outro link no lugar |
| Cidade | `{{CITY}}` |
| Onde viu a vaga | "Gupy" ou "Página de carreiras da empresa (Gupy)". É fato da própria rodada; se só tiver opções sem relação, a mais próxima e anote |

## Termos

- Obrigatório da vaga (privacidade, consulta cadastral, ciência de política): marque se
  `{{ACCEPT_REQUIRED_TERMS}}` for `sim`, e registre no relatório. Com `nao` ou em branco,
  deixe o termo sem marcar, pare em `ready_to_submit` e diga em `pending_for_user` que a
  pessoa precisa marcar. Com revisão, ela marca na aba; sem revisão, o orquestrador não envia
  e a vaga fica `skipped` com a aba fechada.
- Opcional, marketing, newsletter, banco de talentos de terceiros: não marque, salvo
  `{{ACCEPT_MARKETING}}` = `sim`.

## Perguntas abertas

Exemplos: "por que esta vaga", "conte uma conquista", "qual seu sonho", "quem você admira",
"última coisa que aprendeu".

- Monte a resposta com 1 ou 2 fatos do perfil ligados ao que a vaga pede.
- Siga `language-and-tone.md`.
- Pergunta pessoal (sonho, quem admira): resposta curta e neutra, sem inventar história.
  Sempre anote em dúvidas para revisão do tom.

## Anexo de currículo

- Vaga em inglês: `{{CV_EN}}`. Senão: `{{CV_PT}}`. Sem `CV_EN`, use o `CV_PT` e anote em
  dúvidas.
- Use a cópia em `{{OUTPUT_DIR}}/cv/` (caminho Linux).
- Sem `CV_PT`: siga com o currículo já cadastrado na Gupy. Vaga que exige anexo vira
  `skipped` com a dúvida registrada.

## Modal "Apresente-se"

- `{{PERSONALIZE_INTRO}}` = `nao`: clique em finalizar sem personalizar.
- `sim`: até 3 frases no tom de `language-and-tone.md`, ligando o perfil à vaga.

## Respostas aprendidas

Quando o usuário decidir uma dúvida, a regra entra na config local (ou em
`answers.local.md`, também ignorado). Não edite este arquivo com valores pessoais.

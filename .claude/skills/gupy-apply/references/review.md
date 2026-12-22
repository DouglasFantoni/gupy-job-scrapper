# Revisão antes de enviar

Quem lê: o orquestrador, depois de cada lote de vagas. As seções 3, 4 e 7 só valem com a
revisão ligada; as seções 2, 5 e 6 valem sempre, porque o envio é sempre do orquestrador.

## 1. Quando vale

O valor da rodada é resolvido no passo 1 do `SKILL.md`: `options.review_before_submit` da
fila, se vier, senão `REVIEW_BEFORE_SUBMIT`. Só `nao` (ou `false`) desliga.

Desligada, não há resumo nem espera: o orquestrador envia cada vaga em `ready_to_submit`
pelas seções 5 e 6, e o relatório guarda tudo para conferência depois. A confirmação única
antes do primeiro envio está no `SKILL.md`.

## 2. Lote

O orquestrador lança até `MAX_PARALLEL_TABS` subagentes, um por vaga. Cada um preenche tudo e
para em `ready_to_submit`.

O próximo lote só começa quando todas as vagas do lote atual saírem de `ready_to_submit`:
enviada, pulada, ou deixada para depois com `parar`. O teto conta vagas em andamento, não
abas: cada vaga pode ter duas (a da descrição e a do formulário), e a aba do pré-voo é do
orquestrador.

## 3. Resumo de cada vaga

Mostre nesta ordem:

1. Cabeçalho: número no lote, empresa, vaga, regime, nota e URL da aba.
2. Respostas marcadas `[incerta]`, cada uma com o motivo. Vêm primeiro porque são as que mais
   precisam de olho.
3. Textos livres por inteiro, marcados `[texto livre]`.
4. Demais respostas numa tabela `Pergunta | Resposta | Fonte`. A fonte é `config:<CHAVE>`,
   `perfil`, `regra` ou `inferida`.
5. Termos obrigatórios aceitos, termo que ficou para a pessoa marcar e currículo anexado.

## 4. O que a pessoa responde

Numa mensagem só para o lote, por número da vaga:

- `enviar`;
- `editar <pergunta ou número da linha> = <valor>` (pode repetir). Depois da edição, o
  orquestrador mostra o resumo daquela vaga de novo e espera `enviar`;
- `pular`: fecha a aba e marca `skipped` com o motivo "pulada na revisão";
- `parar`: encerra a rodada. As abas ainda em `ready_to_submit` ficam abertas e vão para o
  relatório.

Resposta ambígua: pergunte de novo só sobre a vaga ambígua.

## 5. Quem envia

O próprio orquestrador, na aba da vaga, com as ferramentas do Chrome.

- Campo da tela atual: `form_input`, ou clique e digitação.
- Campo de etapa anterior: use o botão "Voltar" do formulário, edite, avance e confira de novo.
- Se não der para chegar ao campo, não envie. Diga à pessoa que a aba está aberta para ela
  ajustar e enviar, e deixe a vaga em `ready_to_submit`.

## 6. Envio

- Um envio por vez. Respeite `PAUSE_BETWEEN_SUBMITS_S` entre dois cliques finais, contando
  também o último envio de lote anterior.
- Antes de cada clique, confira se ainda cabe em `TARGET_APPLICATIONS` e `DAILY_LIMIT`. Se
  não couber, não envie: a vaga fica em `ready_to_submit` e vai para o relatório.
- Trate o modal "Apresente-se" com `PERSONALIZE_INTRO`, como na seção do modal em
  `answers-playbook.md`. Com `sim`, escreva o texto no tom de `language-and-tone.md`.
- Só marque `applied` quando aparecer "Candidatura finalizada!".
- A vaga passa a contar para `TARGET_APPLICATIONS` e `DAILY_LIMIT` nesse momento.
- Resposta incerta que a pessoa aprovou deixa de ser incerta.
- Se a página cair em login (aba parada por muito tempo), a vaga vira `failed` com o motivo
  "sessão expirada" e pode ser refeita.

## 7. Edição que vira regra

Toda edição feita na revisão entra no `DUVIDAS.md`, em "Decidir para a próxima rodada", com a
chave sugerida. A skill não grava no `config.local.md` sem a pessoa pedir.

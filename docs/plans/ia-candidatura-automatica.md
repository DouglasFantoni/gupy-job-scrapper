# IA no projeto: candidatura automática nas vagas selecionadas

Status: proposta para discussão. Nada aqui foi implementado no backend ou no frontend ainda.
O que já existe é um rascunho da skill em `.claude/skills/gupy-apply/`.

## Problema

Hoje o projeto busca vagas, dá nota de aderência por stack e deixa marcar vagas na tabela.
Depois disso, a candidatura é manual: abrir cada vaga, clicar em "Candidatar-se", passar por
3 a 5 etapas, responder perguntas parecidas toda vez e anexar o PDF certo.

Numa rodada real de 12 candidaturas feita com o Claude dirigindo o navegador
(Claude in Chrome), deu para ver que:

- o fluxo da Gupy é quase sempre o mesmo (Continuar, dados adicionais, perguntas da empresa,
  modal "Apresente-se", tela "Candidatura finalizada!");
- as perguntas se repetem (pretensão, último salário, PcD, parentes na empresa, PEP, origem
  da vaga, tempo de experiência);
- o que mais custou foi escolher vaga ruim (stack fora, presencial em outra cidade) e
  responder pergunta sem ter a regra definida antes;
- vários subagentes em paralelo, cada um na sua aba, funcionaram bem.

A ideia é transformar essa rodada numa skill repetível, ligada à lista de vagas da app.

## Visão geral

```
[app web]  marca vagas  ->  [API]  fila de candidaturas (status=queued)
                                 |
                                 v
[Claude Code]  /gupy-apply  lê a fila, filtra, lança 1 subagente por vaga (aba própria)
                                 |
                                 v
              [Chrome logado na Gupy]  preenche e envia
                                 |
                                 v
[API]  PATCH status (applied / skipped / failed / needs_review) + dúvidas
[arquivos locais]  relatório da rodada + DUVIDAS.md + MELHORIAS.md
```

A skill é a parte "inteligente" (ler a pergunta, decidir a resposta, escrever texto curto).
A app continua sendo a fonte da lista de vagas e passa a guardar o resultado.

## Onde mora a skill

`.claude/skills/gupy-apply/` dentro do repo, como skill de projeto do Claude Code.

- Versionada junto com o código, então mudança no fluxo da Gupy vira PR.
- Dados pessoais ficam em `config.local.md` (ignorado pelo git). O exemplo versionado é
  `config.local.example.md`.
- O perfil canônico (experiências, stack, formação) não é copiado: a config aponta para o
  `profile.json` do Curriculum Optimizer por caminho.
- Saídas de cada rodada (relatório, dúvidas, cópia dos PDFs) vão para `.gupy-apply/` na raiz
  do repo, também ignorado.

Estrutura:

```
.claude/skills/gupy-apply/
  SKILL.md                      gatilhos e orquestração (curto)
  config.local.example.md       modelo de config pessoal (o real é ignorado)
  .gitignore
  references/
    language-and-tone.md        idioma e tom dos textos livres (fácil de trocar)
    answers-playbook.md         regras de resposta por tipo de pergunta e o que fazer na dúvida
    browser-flow.md             passo a passo na Gupy com as ferramentas do Chrome
    job-selection.md            filtros e ordem de prioridade
    reporting.md                relatório, arquivo de dúvidas e retorno para a API
    safety.md                   limites (senha, captcha, termos, ritmo)
    subagent-brief.md           modelo do prompt de cada subagente de vaga
```

A separação é para editar uma coisa sem mexer nas outras: trocar o idioma ou o tom mexe só
em `language-and-tone.md`; mudou uma tela da Gupy, só `browser-flow.md`; mudou a pretensão,
só a config local.

## Como a lista de vagas chega na skill

Três opções, da mais simples para a mais integrada.

| Opção | Como funciona | Prós | Contras |
|---|---|---|---|
| A. Arquivo | Botão na app exporta `apply-queue.json` com as vagas marcadas | Zero mudança no modelo | Resultado não volta para a app sem outro import |
| B. Fila na API (recomendada) | Botão "Candidatar nas selecionadas" cria registros `queued`; a skill lê `GET /api/applications/?status=queued` e devolve com `PATCH` | Estado na app, dá para filtrar "já me candidatei", reprocessar falhas | Precisa de modelo, endpoints e tela |
| C. App dispara o agente | Backend chama o Claude Agent SDK ou `claude -p` e acompanha o progresso | Um clique só | Precisa do Chrome logado e da extensão na mesma máquina; difícil de depurar; custo de tokens escondido |

Proposta: começar com B e manter A como fallback (a skill aceita um arquivo quando a API não
está no ar). C fica para depois, se B se provar estável.

A Fase 0 é a opção A, com o comando `python manage.py export_apply_queue` gerando o arquivo.
O formato do arquivo está em `.claude/skills/gupy-apply/references/apply-queue.md`.

### Modelo sugerido

Um modelo novo em vez de mais campos em `Vacancy`, porque uma vaga pode ter mais de uma
tentativa e cada tentativa tem respostas próprias.

```python
class Application(models.Model):
    STATUS = [
        ('queued', 'Na fila'),
        ('in_progress', 'Em andamento'),
        ('applied', 'Candidatado'),
        ('needs_review', 'Enviada, revisar respostas'),
        ('skipped', 'Pulada'),          # filtro, captcha, teste, vídeo, já candidatado
        ('failed', 'Falhou'),           # erro técnico, sessão caiu
        ('cancelled', 'Cancelada'),     # usuário tirou da fila
    ]
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name='applications')
    status = models.CharField(max_length=20, choices=STATUS, default='queued')
    regime = models.CharField(max_length=10, blank=True)        # clt, pj, estagio, outro
    salary_answer = models.CharField(max_length=100, blank=True)
    skip_reason = models.CharField(max_length=200, blank=True)
    uncertain_answers = models.JSONField(default=list)           # [{pergunta, resposta, motivo}]
    answers = models.JSONField(default=list)                     # tudo que foi respondido
    gupy_application_url = models.URLField(blank=True)
    notes = models.TextField(blank=True)
    queued_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
```

Regra: só uma `Application` ativa (`queued` ou `in_progress`) por vaga, e nada de nova fila
para vaga com `applied`.

O `regime` sai do `Vacancy.type` que o scraper já grava: `vacancy_type_effective` é CLT,
`vacancy_legal_entity` é PJ. Quando a descrição contradiz o tipo, vale a descrição e a
resposta vai para dúvidas.

### Endpoints sugeridos

- `POST /api/applications/bulk/` `{vacancy_ids: [..]}` cria as `queued` e devolve quais já
  tinham candidatura `applied`.
- `GET /api/applications/?status=queued` lista a fila com os dados da vaga (url, título,
  empresa, tipo, workplace, cidade, descrição, `score`, termos achados).
- `POST /api/applications/{id}/start/` marca `in_progress` (evita dois agentes na mesma vaga).
- `PATCH /api/applications/{id}/` grava o resultado.
- Opcional: `GET /api/applications/export/` gera o `apply-queue.json` da opção A.

### Frontend

- Botão "Candidatar nas selecionadas" ao lado da exclusão em lote, usando a seleção que já
  existe na `VacancyTable`.
- Badge de status da candidatura na tabela.
- Uma aba "Candidaturas" com o que foi enviado, o que foi pulado e as dúvidas de cada vaga.
- O botão não executa nada sozinho nas primeiras fases: mostra a instrução "rode
  `/gupy-apply` no Claude Code".

## O que automatizar e o que pedir confirmação

Automático:

- filtrar e ordenar as vagas;
- preencher campos com regra definida na config (pretensão, último salário, PcD, diversidade,
  tempo de experiência, formação, links);
- aceitar termo obrigatório da própria vaga (privacidade, consulta cadastral) quando a config
  autoriza;
- texto curto em pergunta aberta, só com fatos do perfil;
- finalizar o modal "Apresente-se" sem personalizar.

Com confirmação (ou configurável):

- a lista final e o resumo de cada vaga antes do envio (padrão: `REVIEW_BEFORE_SUBMIT: sim`;
  desligado, a skill pede um único "ok" na lista antes do primeiro envio);
- vaga com aderência abaixo do mínimo que o usuário marcou mesmo assim;
- vaga presencial ou híbrida fora das cidades aceitas.

Nunca:

- digitar senha, resolver captcha, fazer teste técnico, gravar vídeo;
- inventar fato (empresa, número, certificação, ferramenta que não está no perfil);
- aceitar termo de marketing ou opt-in opcional.

## Riscos

- **Anti-bot e conta**: a Gupy pode limitar ou bloquear conta com padrão automático.
  Mitigação: ritmo humano (pausa entre envios, limite por dia na config), nada de scripts de
  fetch dentro da página (o classificador de segurança já bloqueia), uso pela interface no
  navegador já logado, parar no primeiro captcha.
- **Termos de uso**: candidatura automatizada pode contrariar os termos da Gupy ou das
  empresas. O usuário assume o risco; o relatório deixa claro o que foi feito pela skill.
- **Resposta falsa ou exagerada**: o maior risco real. Mitigação: playbook com regras fixas,
  tudo que não tem regra vai para dúvidas, nada de fato inventado, e o relatório guarda cada
  resposta dada.
- **Candidatura irreversível**: a Gupy em geral não deixa editar depois de enviar. As dúvidas
  precisam virar regra na config antes da próxima rodada.
- **Candidatar em tudo**: vaga ruim queima a imagem com o recrutador e enche o funil de
  "não". Na rodada real, 5 das 12 vagas tinham stack fora (Java, PHP, mobile) ou presença em
  outra cidade. O filtro roda antes, não depois.
- **Dados pessoais**: config local fora do git; relatórios em `.gupy-apply/` (ignorado).
- **Fluxo da Gupy muda**: `browser-flow.md` isolado para ajustar rápido.
- **Paralelismo**: muitas abas ao mesmo tempo podem derrubar a sessão ou parecer bot.
  Padrão de 2 subagentes simultâneos.

## Roadmap

1. **Fase 0, agora**: skill rodando só com arquivo (`apply-queue.json` gerado por
   `manage.py export_apply_queue` ou montado a mão). Relatório e dúvidas em arquivos. Implementada na skill
   `.claude/skills/gupy-apply` e no comando `export_apply_queue`.
2. **Fase 1**: modelo `Application`, endpoints e botão "Candidatar nas selecionadas", com o
   toggle "Revisar antes de enviar" (ligado por padrão), gravado em
   `options.review_before_submit` da fila ou num campo da `Application`. Também entra o
   endpoint `GET /api/vacancies/apply-queue/`, reaproveitando `jobs/apply_queue.py`, e a
   volta do `API_URL` para a config da skill. A skill lê a fila da API e devolve o status.
3. **Fase 2**: tela de candidaturas com as dúvidas por vaga e um botão "transformar dúvida em
   regra" que gera o trecho para colar na config local (ou grava num modelo `AnswerRule`).
4. **Fase 3**: "Apresente-se" e perguntas abertas personalizadas por vaga com o Curriculum
   Optimizer (resumo e CV por vaga).
5. **Fase 4, opcional**: disparo pela app (Agent SDK), com progresso ao vivo.

## Perguntas em aberto

1. ~~Fila na API (opção B) já na primeira versão, ou começa só com arquivo?~~ Decidido: começa
   com arquivo (Fase 0).
2. ~~A skill pede um "ok" antes de enviar cada lote, ou segue sozinha?~~ Decidido: um switch
   só, `REVIEW_BEFORE_SUBMIT`, padrão `sim` (para na última tela e mostra o resumo). O clique
   final é sempre do orquestrador, com ou sem revisão.
3. Nota mínima de aderência para candidatar sem perguntar (ex.: 50)? E as cidades aceitas
   para híbrido?
4. ~~Limite por dia e número de abas simultâneas?~~ Decidido: 15 por dia e 2 vagas em
   andamento, contando as que esperam em `ready_to_submit`.
5. As regras de resposta ficam só na config local (simples) ou viram dados na app
   (`AnswerRule`, editável pela tela)?
6. CV e "Apresente-se" por vaga com o Curriculum Optimizer já na fase 1, ou só depois que o
   envio básico estiver estável?
7. Candidaturas feitas fora da skill: importar o histórico da Gupy para não repetir?

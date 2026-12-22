# Questionário de preenchimento do gupy-apply

Cada pessoa responde as próprias perguntas. O repositório não traz resposta pronta de ninguém:
só o que é padrão de comportamento da ferramenta (ritmo, limites, revisão ligada) vem
preenchido. Os exemplos abaixo são inventados e servem só para mostrar o formato. Não copie.

Responda uma vez, antes da primeira rodada. Cada resposta vira uma chave do `config.local.md`,
e é com ela que a skill preenche os formulários da Gupy (e de ATS parecidos) sem parar para
perguntar no meio da candidatura.

Dá para fazer de dois jeitos:

- **Sozinho:** copie `config.local.example.md` para `config.local.md` (mesma pasta da skill)
  e preencha, usando este arquivo como guia.
- **Modo guiado:** peça "candidatar nas vagas" sem ter o `config.local.md`. A skill faz as
  perguntas abaixo, uma seção por vez, grava o arquivo e só depois segue. Quando o perfil
  (`PROFILE_PATH`) já tem a resposta, ela aparece preenchida e você só confirma ou corrige.
  Se o `config.local.md` já existe mas falta alguma chave, só as seções que faltam são
  perguntadas.

O `config.local.md` fica fora do git.

Como ler cada pergunta:

- **Por que existe:** o tipo de campo da Gupy que ela cobre.
- **Opções:** o que a skill aceita. Texto livre quando não houver lista.
- **Exemplo:** valor inventado, sempre começando por "ex.:".
- **Em branco:** o que a skill faz se você não responder.

Regra geral do branco, que vale para todas as chaves marcadas como declaração (dado seu, que a
skill não pode adivinhar):

> Campo em branco nunca vira chute. Se a pergunta do formulário for opcional, fica vazia. Se
> for obrigatória, a vaga é pulada (`skipped`, motivo "falta resposta para: <pergunta>") e a
> pergunta vai para o `DUVIDAS.md` com a chave que resolveria. Não há exceção para nenhuma
> chave.

Chaves de perfil (cidade, links, formação) podem usar o que estiver escrito no seu perfil,
sempre registrando a fonte. Chaves de comportamento têm um padrão seguro, descrito em cada uma.

---

## 1. Arquivos

### PROFILE_PATH
Onde está o seu perfil ou currículo em texto?
- **Por que existe:** é a fonte dos fatos para perguntas abertas ("conte uma conquista", "por
  que esta vaga") e para formação e experiência. A skill não inventa nada que não esteja ali.
- **Opções:** caminho de arquivo. Aceita JSON (por exemplo, o formato do Curriculum Optimizer,
  citado só como exemplo de formato) ou um currículo em Markdown ou texto.
- **Exemplo:** ex.: `~/documentos/perfil.json`
- **Em branco:** a skill não começa. Sem perfil ela só conseguiria responder campos de opção,
  e as perguntas abertas sairiam genéricas. O modo guiado insiste nessa.

### CV_PT e CV_EN
Quais PDFs de currículo anexar?
- **Por que existe:** etapa de anexo da candidatura. Vaga escrita em inglês recebe o `CV_EN`.
- **Opções:** caminho de PDF. Caminho do Windows (`C:\...`) funciona: a skill converte para
  `/mnt/c/...` e copia para `OUTPUT_DIR/cv/`, porque o upload só aceita caminho Linux.
- **Exemplo:** ex.: `~/documentos/curriculo.pdf` e `~/documentos/curriculo-en.pdf`
- **Em branco:** sem `CV_PT`, a skill segue com o currículo que já está cadastrado na Gupy, e
  a vaga que exige anexo vira `skipped` com a dúvida registrada. Sem `CV_EN`, usa o `CV_PT` e
  anota em dúvidas quando a vaga é em inglês.

### OUTPUT_DIR
Onde gravar fila, relatórios, dúvidas e a cópia dos PDFs?
- **Por que existe:** cada rodada gera `relatorio.md`, `DUVIDAS.md` e `MELHORIAS.md`, e a fila
  `apply-queue.json` é lida daqui.
- **Opções:** caminho relativo à raiz do repo ou absoluto.
- **Exemplo:** ex.: `.gupy-apply`
- **Em branco:** `.gupy-apply` (já está no `.gitignore`).

---

## 2. Contato e links

Nome, e-mail, telefone e CPF não entram aqui: a Gupy puxa do seu cadastro e a skill não
digita documento. Se uma vaga pedir CPF ou endereço completo, ela é pulada.

### CITY
Em que cidade você mora?
- **Por que existe:** campo "cidade" das perguntas adicionais e filtro de vaga híbrida.
- **Opções:** `Cidade - UF`.
- **Exemplo:** ex.: `Cidade Exemplo - SC`
- **Em branco:** usa o que estiver no seu perfil, registrando a fonte; sem isso, regra geral.

### LINKEDIN_URL
Link do seu LinkedIn.
- **Por que existe:** campo de LinkedIn da candidatura rápida e das perguntas adicionais.
  Muitas empresas deixam obrigatório.
- **Opções:** URL completa.
- **Exemplo:** ex.: `https://www.linkedin.com/in/pessoa-exemplo`
- **Em branco:** usa o que estiver no seu perfil, registrando a fonte; sem isso, regra geral.

### GITHUB_URL
Link do seu GitHub, se você tem.
- **Por que existe:** campo "GitHub" ou "repositório" em vagas técnicas.
- **Opções:** URL completa ou `nao tenho`.
- **Exemplo:** ex.: `https://github.com/pessoa-exemplo`
- **Em branco:** usa o que estiver no seu perfil, registrando a fonte; sem isso, regra geral.

### PORTFOLIO_URL
Tem portfólio, site pessoal ou blog?
- **Por que existe:** campo "portfólio" ou "outros links", comum em vagas criativas e técnicas.
- **Opções:** URL ou `nao tenho`.
- **Exemplo:** ex.: `https://pessoa-exemplo.example`
- **Em branco:** usa o que estiver no seu perfil, registrando a fonte; sem isso, regra geral.
  Campo obrigatório com `nao tenho` também cai na regra geral: a skill não coloca outro link
  no lugar.

---

## 3. Remuneração

Valores mensais brutos, só o número. A skill escreve no formato "R$ X.XXX" nos campos de texto
e escolhe a faixa certa nos campos de lista.

### SALARY_CLT
Pretensão para vaga CLT (na Gupy aparece como "Efetivo").
- **Por que existe:** campo "pretensão salarial", quase sempre obrigatório.
- **Opções:** número.
- **Exemplo:** ex.: `4500`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). O modo guiado pergunta de novo, porque é o campo que mais trava.

### SALARY_PJ
Pretensão para vaga PJ ("Pessoa jurídica").
- **Por que existe:** o mesmo campo, em vaga PJ. Costuma ser diferente da CLT por não ter
  benefícios.
- **Opções:** número.
- **Exemplo:** ex.: `6000`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). O modo guiado pergunta de novo.

### SALARY_UNKNOWN_REGIME
Quando a vaga não diz se é CLT ou PJ, qual pretensão usar?
- **Por que existe:** várias vagas vêm como "outro" ou sem regime na descrição.
- **Opções:** `CLT` ou `PJ`.
- **Exemplo:** ex.: `CLT`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). Vaga sem regime claro e com pretensão obrigatória é pulada.

### LAST_SALARY
Qual valor informar como último salário ou salário atual?
- **Por que existe:** campo "último salário" ou "remuneração atual", comum em empresas grandes.
- **Opções:** número.
- **Exemplo:** ex.: `4000`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). A skill nunca usa a pretensão no lugar do último salário.

---

## 4. Experiência e formação

Perguntas de "quanto tempo de experiência com X" quase sempre vêm em lista fechada. Responda
com a faixa que você marcaria. As faixas aceitas são: `nunca`, `menos de 1 ano`, `1 a 2 anos`,
`2 a 3 anos`, `3 a 4 anos`, `4 a 5 anos`, `mais de 5 anos`. A skill escolhe a opção mais
próxima sem subir o nível.

### YEARS_TOTAL
Quanto tempo de experiência profissional você tem, somando tudo?
- **Por que existe:** pergunta de "tempo total de experiência" e filtros de senioridade.
- **Opções:** uma das faixas acima.
- **Exemplo:** ex.: `3 a 4 anos`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### EXPERIENCE_YEARS
Quanto tempo você tem em cada área ou ferramenta que costuma aparecer nas vagas?
- **Por que existe:** perguntas de tempo com uma área ou ferramenta específica.
- **Opções:** lista `área: faixa`, separada por ponto e vírgula, com as faixas acima.
- **Exemplo:** ex.: `atendimento ao cliente: 2 a 3 anos; gestão de pessoas: nunca; Excel: mais
  de 5 anos`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). Área que não está na lista também cai na regra geral. A skill não responde
  "nunca" só porque a área não aparece no perfil.

### EDUCATION
Qual a sua escolaridade mais alta e em que situação ela está?
- **Por que existe:** campo de escolaridade e perguntas de formação mínima.
- **Opções:** nível, situação (`concluído`, `cursando`, `trancado`) e curso.
- **Exemplo:** ex.: `Ensino superior, concluído, Administração`
- **Em branco:** usa o que estiver no seu perfil, registrando a fonte; sem isso, regra geral.

---

## 5. Idiomas

### ENGLISH_LEVEL
Seu nível de inglês.
- **Por que existe:** pergunta de nível de idioma e campo de idiomas do cadastro.
- **Opções:** `Básico`, `Intermediário`, `Avançado`, `Fluente`.
- **Exemplo:** ex.: `Intermediário`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### SPANISH_LEVEL
Seu nível de espanhol.
- **Por que existe:** mesmo campo, menos comum.
- **Opções:** as mesmas do inglês.
- **Exemplo:** ex.: `Básico`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### OTHER_LANGUAGES
Outros idiomas que você fala.
- **Por que existe:** campo de idiomas e perguntas como "você fala francês?".
- **Opções:** lista `idioma: nível`, separada por ponto e vírgula, com os níveis acima.
- **Exemplo:** ex.: `italiano: Básico; libras: Básico`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### LANGUAGES_OK
Em quais idiomas você aceita vagas e respostas abertas?
- **Por que existe:** filtra vagas escritas em idioma que você não usa e define o idioma das
  respostas livres.
- **Opções:** códigos separados por vírgula: `pt`, `en`, `es`.
- **Exemplo:** ex.: `pt, en`
- **Em branco:** `pt`. Vagas em outro idioma são puladas.

---

## 6. Disponibilidade

### AVAILABILITY_START
Em quanto tempo você consegue começar?
- **Por que existe:** pergunta "disponibilidade para início".
- **Opções:** `imediata`, um prazo em dias ou texto curto.
- **Exemplo:** ex.: `20 dias`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). A skill não presume aviso prévio.

### SCHEDULE_AVAILABILITY
Que horários e escalas você aceita?
- **Por que existe:** perguntas de jornada: horário comercial, turnos, escala, fim de semana,
  plantão.
- **Opções:** texto curto com o que aceita e o que não aceita.
- **Exemplo:** ex.: `horário comercial e turno da tarde; sem fim de semana nem plantão`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

---

## 7. Modelo, local e viagem

### WORKPLACE_OK
Quais modelos de trabalho você aceita?
- **Por que existe:** filtro antes de candidatar e perguntas "você tem disponibilidade para
  trabalho presencial ou híbrido?".
- **Opções:** `remoto`, `hibrido`, `presencial`, separados por vírgula.
- **Exemplo:** ex.: `remoto, hibrido`
- **Em branco:** a skill não roda. É uma das duas chaves obrigatórias, e o modo guiado insiste
  nela.

### HYBRID_CITIES_OK
Em quais cidades você aceita híbrido ou presencial?
- **Por que existe:** vaga híbrida em outra cidade é esforço perdido.
- **Opções:** lista de `Cidade - UF`.
- **Exemplo:** ex.: `Cidade Exemplo - SC, Cidade Vizinha - SC`
- **Em branco:** só a `CITY`. Sem `CITY`, nenhuma: vaga híbrida e presencial são puladas.

### RELOCATION
Aceita se mudar de cidade pela vaga?
- **Por que existe:** pergunta "disponibilidade para mudança".
- **Opções:** `Sim`, `Não`, `Depende da proposta`.
- **Exemplo:** ex.: `Depende da proposta`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). Dizer "Não" por padrão seria escolher por você.

### TRAVEL
Aceita viajar a trabalho?
- **Por que existe:** pergunta "disponibilidade para viagens".
- **Opções:** `Sim`, `Sim, eventualmente`, `Não`.
- **Exemplo:** ex.: `Sim, eventualmente`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). É uma declaração sua, então a skill não escolhe por você.

### OWN_EQUIPMENT
Você tem computador e internet para trabalhar de casa?
- **Por que existe:** pergunta comum em vaga remota.
- **Opções:** `Sim`, `Não`.
- **Exemplo:** ex.: `Sim`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

---

## 8. Elegibilidade

### WORK_AUTHORIZATION
Você pode trabalhar no Brasil sem precisar de visto?
- **Por que existe:** pergunta de elegibilidade de trabalho, comum em empresas grandes.
- **Opções:** `Sim`, `Não, preciso de visto`.
- **Exemplo:** ex.: `Sim`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### AGE_18_PLUS
Você tem 18 anos ou mais?
- **Por que existe:** pergunta de maioridade, comum em vaga de estágio e de atendimento.
- **Opções:** `Sim`, `Não`.
- **Exemplo:** ex.: `Sim`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### DRIVER_LICENSE
Você tem carteira de habilitação?
- **Por que existe:** pergunta de CNH em vagas de campo, vendas externas e logística.
- **Opções:** `Não tenho` ou as categorias `A`, `B`, `AB`, `C`, `D`, `E`.
- **Exemplo:** ex.: `B`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### REGIMES_OK
Quais regimes de contratação você aceita?
- **Por que existe:** filtro antes de candidatar. Evita gastar rodada com vaga de um regime
  que você não quer.
- **Opções:** `CLT`, `PJ`, `estágio`, `temporário`, `outro`, separados por vírgula.
- **Exemplo:** ex.: `CLT, PJ`
- **Em branco:** sem filtro de regime.

---

## 9. PcD e diversidade

Dado sensível. A skill nunca deduz: usa exatamente o que estiver aqui.

### PCD
Você é pessoa com deficiência?
- **Por que existe:** campo PcD do cadastro e de vagas afirmativas.
- **Opções:** `Sim`, `Não`, `Prefiro não informar`.
- **Exemplo:** ex.: `Prefiro não informar`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). A skill não escolhe "Prefiro não informar" sozinha.

### DIVERSITY
Como responder gênero, raça/cor, orientação e identidade?
- **Por que existe:** questionários de diversidade que algumas empresas colocam na etapa de
  perguntas.
- **Opções:** `Prefiro não responder` ou as respostas por item, no formato `gênero: ...;
  raça/cor: ...`.
- **Exemplo:** ex.: `Prefiro não responder`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

---

## 10. Vínculos

### RELATIVES_AT_COMPANY
Tem parentes ou pessoas próximas trabalhando nas empresas para as quais vai se candidatar?
- **Por que existe:** pergunta de conflito de interesse, comum em banco, varejo e indústria.
- **Opções:** `Não` ou `Sim: Empresa A, Empresa B`.
- **Exemplo:** ex.: `Sim: Empresa Exemplo`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). Responder "Não" sem saber seria uma declaração falsa em potencial.

### FORMER_EMPLOYEE_AT
Em quais empresas você já trabalhou e pode aparecer a pergunta "já trabalhou conosco"?
- **Por que existe:** pergunta "você já foi colaborador da empresa?".
- **Opções:** lista de empresas ou `nenhuma`.
- **Exemplo:** ex.: `Empresa Exemplo, Outra Empresa Exemplo`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

### REFERRALS
Alguém indicou você para alguma dessas empresas?
- **Por que existe:** campo de indicação interna.
- **Opções:** `Não` ou `Sim: Empresa A (nome de quem indicou)`.
- **Exemplo:** ex.: `Sim: Empresa Exemplo (Maria Exemplo)`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md).

---

## 11. Pessoa politicamente exposta (PEP)

### PEP
Você é PEP, ou parente próximo de alguém que é?
- **Por que existe:** declaração obrigatória em bancos, fintechs e seguradoras.
- **Opções:** `Sim`, `Não`.
- **Exemplo:** ex.: `Não`
- **Em branco:** regra geral (opcional fica vazio; obrigatório pula a vaga e vai para o
  DUVIDAS.md). É declaração com efeito legal, então a skill não assume.

---

## 12. Termos

### ACCEPT_REQUIRED_TERMS
Pode aceitar os termos obrigatórios da vaga (privacidade, consulta cadastral, ciência da
política da empresa)?
- **Por que existe:** sem esse aceite a Gupy não deixa enviar.
- **Opções:** `sim`, `nao`.
- **Exemplo:** ex.: `sim`
- **Em branco:** `nao`. Com revisão ligada, a skill deixa o termo para você marcar na aba, e a
  vaga espera em `ready_to_submit`. Sem revisão, a vaga fica `skipped`. Cada termo aceito vai
  para o relatório.

### ACCEPT_MARKETING
Pode marcar opt-ins opcionais (newsletter, banco de talentos de terceiros, comunicações)?
- **Por que existe:** caixas opcionais no fim do formulário.
- **Opções:** `sim`, `nao`.
- **Exemplo:** ex.: `nao`
- **Em branco:** `nao`.

---

## 13. Rodada

### TARGET_ROLES
Quais títulos de vaga você aceita?
- **Por que existe:** filtro extra de título, caso a busca da app tenha trazido vagas fora do
  que você quer.
- **Opções:** lista de títulos separados por vírgula. Basta o título conter um deles, sem
  diferenciar maiúscula nem acento.
- **Exemplo:** ex.: `Analista de Suporte, Analista de Atendimento`
- **Em branco:** sem filtro extra de título. A busca da app já filtrou.

### DESIRED_TERMS e BLOCKER_TERMS
Que termos você quer ver na vaga, e quais mostram que ela não é para você?
- **Por que existe:** o filtro da skill. Vaga com termo bloqueado e nenhum termo desejado é
  pulada. A nota de aderência da fila não usa estas chaves: ela vem dos termos preferidos e
  penalizados da config de busca na app.
- **Opções:** listas separadas por vírgula.
- **Exemplo:** ex.: `DESIRED_TERMS: Excel, SAP` e `BLOCKER_TERMS: plantão noturno`
- **Em branco:** usa só a nota e os termos que vêm na fila. Sem as duas chaves, esse corte não
  se aplica.

### MIN_SCORE
Nota mínima de aderência (0 a 100) para candidatar.
- **Por que existe:** a app calcula a nota pelos termos da busca; abaixo dela a vaga é pulada.
- **Opções:** número de 0 a 100.
- **Exemplo:** ex.: `60`
- **Em branco:** `50`. Vaga que você marcou na mão passa com aviso.

### TARGET_APPLICATIONS
Quantas candidaturas enviar por rodada?
- **Por que existe:** a skill para quando chega nesse número.
- **Opções:** número.
- **Exemplo:** ex.: `8`
- **Em branco:** `10`.

### DAILY_LIMIT
Limite de envios por dia, somando todas as rodadas.
- **Por que existe:** muitas candidaturas seguidas parecem automação e podem bloquear a conta.
- **Opções:** número.
- **Exemplo:** ex.: `12`
- **Em branco:** `15`.

### MAX_PARALLEL_TABS
Quantas vagas em andamento ao mesmo tempo?
- **Por que existe:** cada vaga roda num subagente com aba própria. O número é o teto de vagas
  em andamento, contando as paradas esperando a sua revisão. Cada vaga pode abrir duas abas.
- **Opções:** `1` a `3`.
- **Exemplo:** ex.: `2`
- **Em branco:** `2`.

### PAUSE_BETWEEN_SUBMITS_S
Pausa mínima, em segundos, entre dois envios.
- **Por que existe:** ritmo de pessoa, não de robô.
- **Opções:** número, mínimo `30`.
- **Exemplo:** ex.: `90`
- **Em branco:** `60`.

### REVIEW_BEFORE_SUBMIT
Quer revisar cada candidatura antes de ela ser enviada?
- **Por que existe:** é o único switch de confirmação da skill. Ligado, a skill preenche tudo,
  para na última tela (`ready_to_submit`) e mostra um resumo de cada vaga para você aprovar,
  editar ou pular, em lotes de no máximo `MAX_PARALLEL_TABS` vagas. Desligado, a skill envia
  direto, pedindo um único "ok" na lista de vagas antes do primeiro envio. Uma fila gerada com
  `--review` vale para aquela rodada no lugar desta chave.
- **Opções:** `sim`, `nao`.
- **Exemplo:** ex.: `sim`
- **Em branco:** `sim`. Nada sai sem a sua aprovação.

### PERSONALIZE_INTRO
O que fazer no modal "Apresente-se" da Gupy?
- **Por que existe:** no fim de algumas candidaturas a Gupy oferece uma mensagem curta para o
  recrutador.
- **Opções:** `nao` (finaliza sem mensagem) ou `sim` (até 3 frases ligando o seu perfil à
  vaga, no tom de `references/language-and-tone.md`).
- **Exemplo:** ex.: `sim`
- **Em branco:** `nao`.

---

## Depois de responder

1. Confira o `config.local.md` gerado (ou o que você editou).
2. Rode a skill. As dúvidas de cada rodada vão para `OUTPUT_DIR/<data>/DUVIDAS.md`.
3. Quando decidir uma dúvida, a decisão vira valor no `config.local.md` ou regra em
   `answers.local.md` (também fora do git). Na rodada seguinte ela já vale.

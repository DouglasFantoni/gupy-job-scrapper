# Config local do gupy-apply (modelo)

Este arquivo é um modelo. O jeito certo de usar é responder o `onboarding/perguntas.md` ou
deixar o modo guiado da skill fazer as perguntas e gravar o `config.local.md` para você.

O `config.local.md` fica nesta mesma pasta e fora do git: é ali que moram os seus dados
pessoais. Neste modelo não tem nenhuma resposta. As chaves que vêm preenchidas são padrões de
comportamento da ferramenta (ritmo, limites, revisão ligada), não dados seus. Chave de
declaração em branco segue a regra geral do questionário: campo opcional fica vazio e campo
obrigatório pula a vaga.

As seções seguem a ordem do `onboarding/perguntas.md`, que explica cada chave, as opções e o que
acontece quando ela fica em branco. As referências da skill usam `{{NOME}}` para apontar para
estas chaves.

## 1. Arquivos

- PROFILE_PATH:
- CV_PT:
- CV_EN:
- OUTPUT_DIR: .gupy-apply

## 2. Contato e links

- CITY:
- LINKEDIN_URL:
- GITHUB_URL:
- PORTFOLIO_URL:

## 3. Remuneração

- SALARY_CLT:
- SALARY_PJ:
- SALARY_UNKNOWN_REGIME:             (CLT ou PJ)
- LAST_SALARY:

## 4. Experiência e formação

- YEARS_TOTAL:                       (faixa, ex.: 3 a 4 anos)
- EXPERIENCE_YEARS:                  (lista área: faixa, separada por ponto e vírgula)
- EDUCATION:

## 5. Idiomas

- ENGLISH_LEVEL:
- SPANISH_LEVEL:
- OTHER_LANGUAGES:                   (lista idioma: nível)
- LANGUAGES_OK:

## 6. Disponibilidade

- AVAILABILITY_START:
- SCHEDULE_AVAILABILITY:

## 7. Modelo, local e viagem

- WORKPLACE_OK:                      (remoto, hibrido, presencial)
- HYBRID_CITIES_OK:
- RELOCATION:
- TRAVEL:
- OWN_EQUIPMENT:                     (Sim, Não)

## 8. Elegibilidade

- WORK_AUTHORIZATION:
- AGE_18_PLUS:                       (Sim, Não)
- DRIVER_LICENSE:
- REGIMES_OK:                        (CLT, PJ, estágio, temporário, outro)

## 9. PcD e diversidade

- PCD:                               (Sim, Não, Prefiro não informar)
- DIVERSITY:

## 10. Vínculos

- RELATIVES_AT_COMPANY:
- FORMER_EMPLOYEE_AT:
- REFERRALS:

## 11. Pessoa politicamente exposta

- PEP:                               (Sim, Não)

## 12. Termos

- ACCEPT_REQUIRED_TERMS:             (sim, nao)
- ACCEPT_MARKETING: nao

## 13. Rodada

- TARGET_ROLES:
- DESIRED_TERMS:
- BLOCKER_TERMS:
- MIN_SCORE: 50
- TARGET_APPLICATIONS: 10
- DAILY_LIMIT: 15
- MAX_PARALLEL_TABS: 2
- PAUSE_BETWEEN_SUBMITS_S: 60
- REVIEW_BEFORE_SUBMIT: sim
- PERSONALIZE_INTRO: nao

# Gupy Job Scraper

Aplicação web para filtrar, buscar e gerenciar vagas de emprego da Gupy.
Essa nova versão possui interface para configurar buscas, visualizar resultados e gerenciar vagas encontradas.

Projeto ainda em desenvolvimento

## Arquitetura

- **Backend**: Django + Django REST Framework (API REST)
- **Frontend**: Next.js + TypeScript + Tailwind CSS
- **Banco de Dados**: SQLite
- **Single-user**: sem autenticação de usuários por enquanto

## Configuração

### Variáveis de Ambiente (Opcional)

O projeto funciona sem arquivo `.env` usando valores padrão. Se quiser personalizar, crie um arquivo `.env` na raiz do projeto:

```env
# Django
SECRET_KEY=
DJANGO_DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
```

Há um modelo comentado em `.env.example` (`cp .env.example .env`).

**Notas:**
- Todas essas variáveis têm valores padrão no código, então o arquivo `.env` é opcional para desenvolvimento. Se existir, o Docker Compose o carrega no container do backend (`env_file`); se não existir, nada quebra.
- `DJANGO_DEBUG` liga/desliga o modo debug: `1`, `true`, `yes` e `on` (sem diferenciar maiúsculas) ligam, vazio ou valor não reconhecido desliga; só se a variável estiver ausente vale `True`. O nome antigo `DEBUG` ainda é aceito (se `DJANGO_DEBUG` estiver definida, mesmo vazia, ela decide).
- Com debug desligado, `SECRET_KEY` passa a ser obrigatória e `ALLOWED_HOSTS` define os hosts aceitos (vazio usa `localhost,127.0.0.1`). Para gerar uma chave: `python3 -c "import secrets; print(secrets.token_urlsafe(50))"`.
- `LOG_LEVEL` controla os logs das buscas no console (`docker compose logs -f backend`): `DEBUG`, `INFO`, `WARNING`, `ERROR` ou `CRITICAL` (sem diferenciar maiúsculas); ausente ou vazio vale `INFO`, outro valor impede o backend de subir. `LOG_LEVEL=DEBUG` mostra as URLs chamadas na API da Gupy, os filtros usados e cada página recebida.
- Mudanças no `.env` exigem recriar o container: `docker compose up -d --force-recreate backend`.

#### Frontend

A variável `NEXT_PUBLIC_API_URL` já está configurada no `docker-compose.yml` como `http://localhost:8000`. Não é necessário criar `.env.local` quando usando Docker.

#### Banco de Dados

As migrações são executadas automaticamente no startup do backend. O banco de dados SQLite é persistido através do volume montado `./apps/api:/app` no Docker Compose (arquivo `db.sqlite3` será criado em `apps/api/` no host). Como é uma pasta do host (e não um volume do Docker), `docker compose down -v` **não** apaga o banco.

Buscas que estavam em andamento quando o backend reiniciou são marcadas como erro no startup (`manage.py recover_stale_searches`), para não ficarem eternamente "em execução".

Cuidados com essa recuperação:
- Ela roda no entrypoint, a cada container que sobe. `docker compose run --rm backend <comando>` também passa pelo entrypoint e marca como erro as buscas que o backend em execução ainda está processando. Para comandos avulsos com o backend no ar, use `docker compose exec backend <comando>`.
- O autoreload do `runserver` (ao salvar um `.py`) reinicia o processo sem passar pelo entrypoint: uma busca em andamento é interrompida e fica "em execução" até o próximo start do container (`docker compose restart backend`) ou até rodar `docker compose exec backend python manage.py recover_stale_searches`. Evite editar o backend enquanto uma busca roda.

## Pré-requisitos

- Docker e Docker Compose v2.24 ou superior (comando `docker compose`), **ou**
- Python 3.12+, Node.js 22+ e pnpm 12 para rodar sem Docker (veja "Rodando sem Docker")

Com Docker não é necessário instalar Python, Node.js nem pnpm na máquina. As imagens usam Python 3.14, Node 26 (LTS) e pnpm 12.30.1 (versão fixada no `Dockerfile` e no `packageManager` do `package.json`).

## Uso

### Executar a Aplicação

Execute a aplicação completa com Docker Compose:

```bash
# Build e start dos serviços
docker compose up --build

# Ou apenas start (se já buildou antes)
docker compose up
```

**Como funciona:**
- Dependências Python e Node.js são instaladas automaticamente dentro dos containers
- O package scraper (`packages/scraper`) é instalado automaticamente no backend
- Migrações do banco são executadas automaticamente no startup
- Código é montado como volume para hot reload (alterações são refletidas automaticamente)
- Backend Django na porta 8000
- Frontend Next.js na porta 3000
- As portas são publicadas apenas em `127.0.0.1`: a API não tem autenticação e foi pensada para uso local single-user. Não exponha na rede sem colocar autenticação na frente
- Como a publicação é só em IPv4 (`127.0.0.1`), se `localhost` resolver para IPv6 (`::1`) na sua máquina e a página não abrir, use http://127.0.0.1:3000
- O backend roda como root dentro do container (veja "Container do backend como root" em Troubleshooting)
- `node_modules` e `.next` do frontend ficam em volumes anônimos do container; o `node_modules` do host não é usado

**Acesse:** http://localhost:3000

### Rodando sem Docker

Útil quando não há daemon do Docker (WSL sem Docker Desktop, por exemplo). Rode os comandos a partir da raiz do repositório.

Backend (porta 8000), em um terminal:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e packages/scraper -r apps/api/requirements.txt

cd apps/api
python manage.py migrate
python manage.py runserver 8000
```

O banco fica em `apps/api/db.sqlite3` (troque com `DB_PATH=/caminho/db.sqlite3`). O `.env` da raiz é lido normalmente (o `load_dotenv` sobe as pastas até achar).

Frontend (porta 3000), em outro terminal:

```bash
npm install -g pnpm@12.30.1   # o corepack não vem mais no Node 25+
cd apps/frontend
pnpm install
pnpm dev
```

O frontend chama `http://localhost:8000` por padrão; para outro endereço use `NEXT_PUBLIC_API_URL=http://host:porta pnpm dev`.

Testes sem Docker (com a venv ativa):

```bash
(cd apps/api && pytest)
(cd packages/scraper && pytest)
(cd apps/frontend && pnpm test)
```

### Executar Apenas Backend ou Frontend

```bash
# Apenas backend (porta 8000)
docker compose up --build backend

# Apenas frontend (backend precisa estar rodando separadamente para a API funcionar)
docker compose up --build frontend
```

### Comandos Úteis

#### Docker Compose

```bash
# Parar os serviços
docker compose down

# Parar e remover volumes anônimos (node_modules/.next do frontend; NÃO apaga o banco)
docker compose down -v

# Rebuild completo sem cache
docker compose build --no-cache

# Ver logs
docker compose logs -f

# Ver logs de um serviço específico
docker compose logs -f backend
docker compose logs -f frontend
```

#### Backend Django (via Docker)

```bash
# Criar migrações (se mudar models)
docker compose exec backend python manage.py makemigrations

# Aplicar migrações
docker compose exec backend python manage.py migrate

# Criar superusuário (para admin)
docker compose exec backend python manage.py createsuperuser

# Acessar admin
# http://localhost:8000/admin

# Shell do Django
docker compose exec backend python manage.py shell

# Executar comando genérico
docker compose exec backend python manage.py <comando>
```

#### Frontend Next.js (via Docker)

```bash
# Rodar dev (já está rodando via docker compose)
docker compose exec frontend pnpm run dev

# Build de produção
docker compose exec frontend pnpm run build

# Executar comando genérico
docker compose exec frontend pnpm <comando>
```

**Nota:** Se o container não estiver rodando, use `docker compose run --rm frontend` ao invés de `docker compose exec frontend`.

### Qualidade de Código (Frontend)

```bash
# Executar lint (ESLint)
docker compose exec frontend pnpm run lint

# Checagem TypeScript (sem emitir arquivos)
docker compose exec frontend pnpm exec tsc --noEmit

# Executar lint e checagem TypeScript em sequência
docker compose exec frontend sh -c "pnpm run lint && pnpm exec tsc --noEmit"
```

## API Endpoints

### Configs

- `GET /api/configs/` - Listar configurações
- `POST /api/configs/` - Criar configuração
- `GET /api/configs/latest/` - Última configuração

### Searches

- `GET /api/searches/` - Listar buscas
- `POST /api/searches/` - Criar nova busca
- `GET /api/searches/{id}/status/` - Status da busca

### Vacancies

- `GET /api/vacancies/` - Listar vagas (query params: `search_id`, `exclude_deleted`, `type`, `ordering=score`, `min_score`)
  - Com `search_id`, cada vaga traz `score` (0 a 100), `matched_keywords` e `penalized_keywords`, calculados com a stack desejada da config da busca. Sem termos configurados, `score` vem `null` e `ordering`/`min_score` não têm efeito.
  - `type` filtra pelo regime, aceita lista separada por vírgula (ex.: `vacancy_type_effective,vacancy_legal_entity`).
- `POST /api/vacancies/{id}/view/` - Marcar vaga como vista
- `POST /api/vacancies/{id}/delete/` - Soft delete de vaga
- `GET /api/vacancies/open-all-unviewed/` - URLs de vagas não vistas

## Funcionalidades

1. **Configuração de Busca**: Formulário para configurar parâmetros de busca
2. **Busca Assíncrona**: Busca de vagas em background com atualização de status
3. **Tabela de Vagas**: Exibição de vagas com filtros e ações
4. **Marcar como Vista**: Ao clicar em "Ver Vaga", a vaga é marcada como vista
5. **Soft Delete**: Exclusão visual de vagas (não remove do banco)
6. **Abrir Todas Não Vistas**: Botão para abrir todas as vagas não vistas em novas abas
7. **Aderência à stack**: na config, "Stack Desejada" e "Termos que Reduzem a Aderência" geram uma nota de 0 a 100 por vaga. A lista pode ser ordenada por essa nota ou por data. A conta: cada termo da stack achado no título ou na descrição vale a mesma fração de 100, e cada termo de redução tira 20 pontos. A nota é calculada na hora da listagem com os termos atuais da config, então as vagas já salvas não precisam ser buscadas de novo para ganhar nota (pela tela, salvar a config ainda dispara uma busca nova). Com muitos milhares de vagas numa busca a listagem fica mais lenta, porque a nota é calculada a cada requisição.

## Testes

### Backend (via Docker)

```bash
# Executar todos os testes
docker compose exec backend pytest jobs/tests/ -v

# Executar com coverage
docker compose exec backend pytest jobs/tests/ --cov=jobs --cov-report=html

# Executar testes específicos
docker compose exec backend pytest jobs/tests/test_utils.py -v
docker compose exec backend pytest jobs/tests/test_services.py -v
```

### Package scraper (fora do Docker)

```bash
cd packages/scraper
pip install -e ".[dev]"
pytest
```

### Frontend (via Docker)

```bash
# Executar testes
docker compose exec frontend pnpm test

# Testes em modo watch
docker compose exec frontend pnpm run test:watch

# Coverage
docker compose exec frontend pnpm run test:coverage
```

**Nota:** Se o container não estiver rodando, use `docker compose run --rm frontend` ao invés de `docker compose exec frontend`.

## Migrations (Banco de Dados)

As migrations são versionadas no repositório em `apps/api/jobs/migrations/`.

### Aplicar migrations

As migrations são aplicadas automaticamente ao iniciar o container. Para aplicar manualmente:

```bash
docker compose exec backend python manage.py migrate
```

### Criar novas migrations

Após alterar os models em `apps/api/jobs/models.py`:

```bash
docker compose exec backend python manage.py makemigrations
```

### Verificar status das migrations

```bash
# Ver quais migrations foram aplicadas
docker compose exec backend python manage.py showmigrations

# Verificar se há migrations pendentes de criação
docker compose exec backend python manage.py makemigrations --check --dry-run
```

### Boas práticas

- Sempre commitar as migrations junto com as mudanças nos models
- Nunca editar migrations já aplicadas em produção
- Revisar o conteúdo das migrations antes de commitar

## Estrutura do Projeto

```
.
├── apps/
│   ├── api/                   # Backend Django
│   │   ├── jobs/              # App Django para gerenciar vagas
│   │   │   ├── tests/         # Testes do backend
│   │   │   ├── management/    # Comando recover_stale_searches
│   │   │   ├── migrations/    # Migrations do banco
│   │   │   ├── models.py      # Modelos de dados
│   │   │   ├── ranking.py     # Nota de aderência por stack
│   │   │   ├── views.py       # Viewsets da API (dispara a busca em background)
│   │   │   └── ...
│   │   ├── scraper/           # Projeto Django
│   │   ├── manage.py          # Django management script
│   │   └── requirements.txt   # Dependências Python
│   └── frontend/              # Aplicação Next.js
│       ├── app/               # App router do Next.js
│       ├── components/        # Componentes React
│       ├── hooks/             # React hooks
│       └── ...
├── packages/
│   └── scraper/               # Package reutilizável para scraping
│       ├── gupy_scraper/      # api_client.py (API da Gupy) e services.py (filtros)
│       └── tests/             # Testes do scraper
├── docker-compose.yml         # Docker Compose para aplicação web
├── Dockerfile.backend         # Dockerfile para Django
└── README.md                  # Este arquivo
```

### Arquitetura

- **Backend (apps/api)**: Django + Django REST Framework
  - Utiliza o package `packages/scraper` para fazer scraping da API Gupy
  - O package é instalado em modo desenvolvimento dentro do container Docker
- **Frontend (apps/frontend)**: Next.js + TypeScript + Tailwind CSS
- **Package Scraper (packages/scraper)**: Package Python reutilizável para scraping da API Gupy

## Modelos de Banco de Dados

- **Config**: Configurações de busca
- **Search**: Buscas executadas com snapshot da config
- **Vacancy**: Vagas encontradas (unique por job_id)
- **SearchVacancy**: Relacionamento ManyToMany entre Search e Vacancy

## Trabalhando com o Package Scraper

O package scraper (`packages/scraper`) é instalado automaticamente no backend em modo desenvolvimento. Para fazer alterações:

1. Edite os arquivos em `packages/scraper/gupy_scraper/`
2. As alterações são refletidas automaticamente via hot reload (volume montado)
3. Se necessário, reinicie o container: `docker compose restart backend`

### Adicionar Nova Funcionalidade ao Scraper

1. Edite os arquivos em `packages/scraper/gupy_scraper/`
2. O package é instalado em modo desenvolvimento (`pip install -e`), então as alterações são imediatas
3. Teste importando no backend: `from gupy_scraper import JobScraperService`

## Troubleshooting

### Backend não inicia

- Verifique se Docker está rodando
- Verifique logs: `docker compose logs backend`
- Verifique se a porta 8000 está livre
- Tente rebuild: `docker compose build --no-cache backend`

### Frontend não conecta ao backend

- Certifique-se que o backend está rodando: `docker compose ps`
- Verifique logs do backend: `docker compose logs backend`
- Verifique CORS no `apps/api/scraper/settings.py`
- Verifique se `NEXT_PUBLIC_API_URL` está correto no `docker-compose.yml`

### Erro de migrações

```bash
# Resetar banco (CUIDADO: apaga todos os dados)
docker compose down
rm apps/api/db.sqlite3*
docker compose up --build
```

### Problemas com Docker

```bash
# Rebuild completo sem cache
docker compose build --no-cache
docker compose up

# Limpar containers e volumes anônimos
docker compose down -v

# Ver logs detalhados
docker compose logs -f
```

### Container do backend como root

O backend roda como root no container de propósito. `apps/api` é montado do host (`./apps/api:/app`) e o `db.sqlite3` mora ali: com um usuário fixo no container (ex.: UID 1000), um host com outro UID, ou um `db.sqlite3` criado como root por versões anteriores, deixaria o banco somente leitura (`attempt to write a readonly database`). Como as portas só escutam em `127.0.0.1`, o ganho de segurança não compensa esse risco no uso local.

Se quiser rodar com o seu usuário, crie um `docker-compose.override.yml` (o Compose lê automaticamente):

```yaml
services:
  backend:
    user: "1000:1000"   # saída de: id -u e id -g
```

Antes, garanta que `apps/api/db.sqlite3*` pertence a esse usuário (`sudo chown "$(id -u):$(id -g)" apps/api/db.sqlite3*`).

### Package Scraper não é encontrado

- Verifique se o volume está montado corretamente no `docker-compose.yml`
- Verifique se o package está sendo instalado no Dockerfile: `pip install -e /opt/scraper`
- Rebuild o backend: `docker compose build --no-cache backend`

## Notas Importantes

- Vagas duplicadas são evitadas através de unique constraint em `job_id`
- Soft delete: vagas excluídas têm `deleted_at` preenchido
- Vagas vistas têm `viewed_at` preenchido
- A lógica de scraping está centralizada em `packages/scraper/gupy_scraper/` (`api_client.py` e `services.py`)
- A API da Gupy (`portal.gupy.io/api/job-search/jobs`) limita a janela de resultados a 10.000 por palavra-chave e aceita no máximo 100 vagas por página; o scraper pagina automaticamente
- O filtro de país é ignorado pela API da Gupy atualmente
- O estado deve ser informado pelo nome completo (ex.: `São Paulo`), não pela sigla

## Links Úteis

- API Gupy: https://portal.gupy.io/api/job-search/jobs
- Docs Gupy: https://developers.gupy.io/reference/authentication

## Contribuições

Sinta-se à vontade para enviar pull requests.
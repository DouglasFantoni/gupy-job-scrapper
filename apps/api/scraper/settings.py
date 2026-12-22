"""
Django settings for scraper project.
"""

from pathlib import Path
import os
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

TRUTHY = ('1', 'true', 'yes', 'on')
DEFAULT_ALLOWED_HOSTS = 'localhost,127.0.0.1'


def env_list(name, default):
    """Lista separada por vírgula; variável ausente ou vazia usa o padrão."""
    value = os.getenv(name, '').strip() or default
    return [item.strip() for item in value.split(',') if item.strip()]


# DJANGO_DEBUG tem prioridade; DEBUG continua aceito por compatibilidade.
# A variável definida decide, mesmo vazia: só 1/true/yes/on (sem diferenciar
# maiúsculas) ligam; vazio ou outro valor desliga. Só sem as duas vale True.
DEBUG = os.getenv('DJANGO_DEBUG', os.getenv('DEBUG', 'True')).strip().lower() in TRUTHY

SECRET_KEY = os.getenv('SECRET_KEY') or ('django-insecure-dev-key-change-in-production' if DEBUG else None)
if not SECRET_KEY:
    raise ImproperlyConfigured('SECRET_KEY é obrigatório quando DEBUG=False')

# ALLOWED_HOSTS= vazio no .env viraria [] e toda requisição daria 400
ALLOWED_HOSTS = ['*'] if DEBUG else env_list('ALLOWED_HOSTS', DEFAULT_ALLOWED_HOSTS)

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'corsheaders',
    'jobs',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'scraper.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'scraper.wsgi.application'


# Database
# https://docs.djangoproject.com/en/5.0/ref/settings/#databases

# Database path - usar /app/db.sqlite3 no Docker ou db.sqlite3 localmente
DB_PATH = os.getenv('DB_PATH', str(BASE_DIR / 'db.sqlite3'))

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': DB_PATH,
    }
}


# Password validation
# https://docs.djangoproject.com/en/5.0/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

LANGUAGE_CODE = 'pt-br'

TIME_ZONE = 'America/Sao_Paulo'

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/5.0/howto/static-files/

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# Default primary key field type
# https://docs.djangoproject.com/en/5.0/ref/settings/#default-auto-field

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Django REST Framework
REST_FRAMEWORK = {
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 500,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
    'DEFAULT_PARSER_CLASSES': [
        'rest_framework.parsers.JSONParser',
    ],
}

# CORS settings
CORS_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True


# Logging: sem isto os logger.info de `jobs` e `gupy_scraper` (progresso das
# buscas) não aparecem no console/docker logs, porque o Python só mostra
# WARNING+ quando não há handler. LOG_LEVEL=DEBUG mostra detalhes das buscas
# (URLs chamadas na API da Gupy, filtros usados, páginas recebidas).
_LOG_LEVELS = ('CRITICAL', 'ERROR', 'WARNING', 'INFO', 'DEBUG')
# ausente ou vazio vale INFO (como ALLOWED_HOSTS vazio usa o padrão)
LOG_LEVEL = os.getenv('LOG_LEVEL', '').strip().upper() or 'INFO'
if LOG_LEVEL not in _LOG_LEVELS:
    raise ImproperlyConfigured(f'LOG_LEVEL inválido: {LOG_LEVEL!r}. Use um de {", ".join(_LOG_LEVELS)}')

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '{levelname} {asctime} {name} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
    },
    'loggers': {
        # propagate=False evita linha duplicada se o root ganhar handler
        'jobs': {'handlers': ['console'], 'level': LOG_LEVEL, 'propagate': False},
        'gupy_scraper': {'handlers': ['console'], 'level': LOG_LEVEL, 'propagate': False},
    },
}

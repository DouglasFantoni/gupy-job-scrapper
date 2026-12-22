"""
Testes das variáveis de ambiente lidas em scraper/settings.py

Cada caso importa o settings num processo novo, com o ambiente controlado.
"""
import json
import logging
import os
import subprocess
import sys
from pathlib import Path

import pytest

API_DIR = Path(__file__).resolve().parents[2]
VARS = ('DJANGO_DEBUG', 'DEBUG', 'SECRET_KEY', 'ALLOWED_HOSTS', 'LOG_LEVEL')


def load_settings(**env):
    """Importa scraper.settings só com as variáveis dadas.

    As omitidas são REMOVIDAS do ambiente (ausente e vazia são casos diferentes)
    e o load_dotenv é neutralizado para não ler o .env de pastas-pai.
    """
    full_env = {k: v for k, v in os.environ.items() if k not in VARS}
    full_env.update(env)
    code = (
        'import json, dotenv; dotenv.load_dotenv = lambda *a, **k: False; '
        'import scraper.settings as s; '
        'print(json.dumps({"DEBUG": s.DEBUG, "ALLOWED_HOSTS": s.ALLOWED_HOSTS, '
        '"LOG_LEVEL": s.LOG_LEVEL, '
        '"LOGGER_LEVELS": {k: v["level"] for k, v in s.LOGGING["loggers"].items()}}))'
    )
    result = subprocess.run(
        [sys.executable, '-c', code], cwd=API_DIR, env=full_env,
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr)
    return json.loads(result.stdout)


@pytest.mark.parametrize('value', ['1', 'true', 'True', 'TRUE', 'yes', 'YES', 'on', 'On', ' on '])
def test_debug_ligado(value):
    assert load_settings(DJANGO_DEBUG=value)['DEBUG'] is True


@pytest.mark.parametrize('value', ['0', 'false', 'False', 'no', 'off', 'maybe', '', '  '])
def test_debug_desligado(value):
    assert load_settings(DJANGO_DEBUG=value, SECRET_KEY='x')['DEBUG'] is False


def test_debug_padrao_ligado():
    # só a ausência das duas variáveis liga o debug
    assert load_settings()['DEBUG'] is True


def test_django_debug_vazio_desliga_e_exige_secret_key():
    with pytest.raises(RuntimeError, match='ImproperlyConfigured'):
        load_settings(DJANGO_DEBUG='')


def test_django_debug_vazio_tem_prioridade_sobre_debug():
    assert load_settings(DJANGO_DEBUG='', DEBUG='true', SECRET_KEY='x')['DEBUG'] is False


def test_debug_legado_vazio_desliga():
    assert load_settings(DEBUG='', SECRET_KEY='x')['DEBUG'] is False


def test_debug_legado_ainda_aceito():
    assert load_settings(DEBUG='off', SECRET_KEY='x')['DEBUG'] is False


def test_django_debug_tem_prioridade():
    assert load_settings(DJANGO_DEBUG='false', DEBUG='true', SECRET_KEY='x')['DEBUG'] is False


def test_allowed_hosts_vazio_usa_padrao():
    settings = load_settings(DJANGO_DEBUG='false', SECRET_KEY='x', ALLOWED_HOSTS='')
    assert settings['ALLOWED_HOSTS'] == ['localhost', '127.0.0.1']


def test_allowed_hosts_so_espacos_e_virgulas_usa_padrao():
    settings = load_settings(DJANGO_DEBUG='false', SECRET_KEY='x', ALLOWED_HOSTS='  ')
    assert settings['ALLOWED_HOSTS'] == ['localhost', '127.0.0.1']


def test_allowed_hosts_lista():
    settings = load_settings(DJANGO_DEBUG='false', SECRET_KEY='x', ALLOWED_HOSTS=' exemplo.com , ,api.local ')
    assert settings['ALLOWED_HOSTS'] == ['exemplo.com', 'api.local']


def test_allowed_hosts_com_debug():
    assert load_settings(DJANGO_DEBUG='true', ALLOWED_HOSTS='exemplo.com')['ALLOWED_HOSTS'] == ['*']


def test_secret_key_obrigatoria_sem_debug():
    with pytest.raises(RuntimeError, match='SECRET_KEY'):
        load_settings(DJANGO_DEBUG='false')


def test_log_level_padrao_info():
    settings = load_settings()
    assert settings['LOG_LEVEL'] == 'INFO'
    assert settings['LOGGER_LEVELS'] == {'jobs': 'INFO', 'gupy_scraper': 'INFO'}


def test_log_level_vazio_usa_info():
    assert load_settings(LOG_LEVEL='  ')['LOG_LEVEL'] == 'INFO'


def test_log_level_debug_sem_diferenciar_maiusculas():
    settings = load_settings(LOG_LEVEL=' debug ')
    assert settings['LOG_LEVEL'] == 'DEBUG'
    assert settings['LOGGER_LEVELS'] == {'jobs': 'DEBUG', 'gupy_scraper': 'DEBUG'}


def test_log_level_invalido_falha():
    with pytest.raises(RuntimeError, match='LOG_LEVEL'):
        load_settings(LOG_LEVEL='verbose')


@pytest.mark.parametrize('name', ['jobs', 'gupy_scraper'])
def test_loggers_das_buscas_mostram_info(name):
    # Django já aplicou LOGGING neste processo: os INFO das buscas chegam ao console
    logger = logging.getLogger(name)
    assert logger.isEnabledFor(logging.INFO)
    assert any(isinstance(h, logging.StreamHandler) for h in logger.handlers)
    assert logger.propagate is False

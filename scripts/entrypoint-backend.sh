#!/bin/sh
set -e

echo "==> Aplicando migrations..."
python manage.py migrate --noinput

echo "==> Recuperando buscas interrompidas..."
python manage.py recover_stale_searches

echo "==> Inicializacao concluida!"
exec "$@"

#!/bin/sh
set -e

echo "==> Instalando dependências..."
CI=true pnpm install --frozen-lockfile

echo "==> Iniciando servidor de desenvolvimento..."
exec "$@"

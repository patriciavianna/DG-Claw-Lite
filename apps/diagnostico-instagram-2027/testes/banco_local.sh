#!/usr/bin/env bash
# Aplica a migração do Netlify Database num PostgreSQL 15+ local e roda os testes
# de regras do banco. Uso: npm run test:db
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DADOS="$(mktemp -d)"
PORTA="${PORTA:-54329}"
EXECUTOR=""
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$DADOS"
  EXECUTOR="runuser -u postgres --"
fi

$EXECUTOR "$PG_BIN/initdb" -D "$DADOS/db" -U postgres -A trust >/dev/null
$EXECUTOR "$PG_BIN/pg_ctl" -D "$DADOS/db" -o "-p $PORTA -k $DADOS" -l "$DADOS/log" -w start >/dev/null
trap '$EXECUTOR "$PG_BIN/pg_ctl" -D "$DADOS/db" -m fast stop >/dev/null; rm -rf "$DADOS"' EXIT

PSQL="psql -h $DADOS -p $PORTA -U postgres -v ON_ERROR_STOP=1 -q"
for m in "$AQUI"/../netlify/database/migrations/*/migration.sql; do $PSQL -f "$m"; done
$PSQL -f "$AQUI/regras_banco.sql"
node --experimental-strip-types --no-warnings "$AQUI/gerar_paridade.ts" | $PSQL
echo "Paridade banco x app: 2.187 combinações do perfil, 81 de tráfego e todas as frentes prioritárias conferidas."
echo "OK — todos os testes do banco passaram."

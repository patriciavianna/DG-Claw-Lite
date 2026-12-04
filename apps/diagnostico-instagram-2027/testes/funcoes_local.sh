#!/usr/bin/env bash
# Roda as Netlify Functions (código real) contra um PostgreSQL local.
# Uso: npm run test:funcoes
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
DADOS="$(mktemp -d)"; PORTA="${PORTA:-54330}"; EXECUTOR=""
if [ "$(id -u)" = "0" ]; then chown -R postgres "$DADOS"; EXECUTOR="runuser -u postgres --"; fi
$EXECUTOR "$PG_BIN/initdb" -D "$DADOS/db" -U postgres -A trust >/dev/null
$EXECUTOR "$PG_BIN/pg_ctl" -D "$DADOS/db" -o "-p $PORTA -k $DADOS -c listen_addresses=127.0.0.1" -l "$DADOS/log" -w start >/dev/null
trap '$EXECUTOR "$PG_BIN/pg_ctl" -D "$DADOS/db" -m fast stop >/dev/null; rm -rf "$DADOS"' EXIT
for m in "$AQUI"/../netlify/database/migrations/*/migration.sql; do
  psql -h "$DADOS" -p "$PORTA" -U postgres -v ON_ERROR_STOP=1 -q -f "$m"
done
NETLIFY_DB_URL="postgres://postgres@127.0.0.1:$PORTA/postgres" ADMIN_PRINCIPAIS="dona@exemplo.com" \
  node --experimental-strip-types --no-warnings "$AQUI/funcoes.test.mts"

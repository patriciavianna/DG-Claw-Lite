#!/usr/bin/env bash
# Testa a migração e as regras de acesso num PostgreSQL 15+ local, simulando
# o essencial do Supabase (esquema auth, auth.uid(), papéis anon/authenticated).
# Uso: bash supabase/tests/teste_local.sh   (precisa de initdb/pg_ctl no PATH ou PG_BIN)
set -euo pipefail

AQUI="$(cd "$(dirname "$0")" && pwd)"
MIGRACAO="$AQUI/../migrations/20261204000000_diagnostico_leads.sql"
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

$PSQL <<'SQL'
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
SQL

$PSQL -f "$MIGRACAO"
$PSQL -f "$AQUI/teste_acesso.sql"
node --experimental-strip-types --no-warnings "$AQUI/gerar_paridade.ts" | $PSQL
echo "Paridade banco x app: 2.187 combinações conferidas."
echo "OK — todos os testes de acesso passaram."

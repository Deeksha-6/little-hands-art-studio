#!/usr/bin/env bash
# Runs the access-rule tests against a throwaway database.
# Usage: PGHOST=localhost PGUSER=postgres scripts/test-rls.sh   (any Postgres 15+)
set -euo pipefail
db="rls_test_$$"
createdb "$db"
trap 'dropdb "$db"' EXIT
psql -d "$db" -q -v ON_ERROR_STOP=1 \
  -f supabase/tests/00_supabase_stub.sql \
  -f supabase/migrations/0001_init.sql \
  -f supabase/tests/rls_test.sql

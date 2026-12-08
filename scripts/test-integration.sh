#!/usr/bin/env bash
set -euo pipefail

if docker compose --profile test ps --quiet postgres-test | grep -q .; then
  echo "postgres-test is already running; stop it with 'docker compose --profile test rm --stop --force postgres-test', then rerun." >&2
  exit 1
fi

trap 'docker compose --profile test rm --stop --force --volumes postgres-test >/dev/null 2>&1 || true' EXIT

docker compose --profile test up --detach --wait postgres-test
export DATABASE_URL="postgresql://postgres:localpassword@$(docker compose --profile test port postgres-test 5432)/elysium_test"
bun run db:migrate
RUN_DATABASE_TESTS=1 bun run --cwd packages/backend test

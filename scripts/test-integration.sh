#!/usr/bin/env bash
set -euo pipefail

project="elysium-test-$$"
compose() { docker compose --project-name "$project" --profile test "$@"; }

trap 'compose down --volumes >/dev/null 2>&1 || true' EXIT

compose up --detach --wait postgres-test
export DATABASE_URL="postgresql://postgres:localpassword@$(compose port postgres-test 5432)/elysium_test"
bun run db:migrate
RUN_DATABASE_TESTS=1 bun run --cwd packages/backend test

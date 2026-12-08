#!/usr/bin/env bash
set -euo pipefail

export TEST_POSTGRES_PORT="${TEST_POSTGRES_PORT:-55434}"
export DATABASE_URL="postgresql://postgres:localpassword@localhost:${TEST_POSTGRES_PORT}/elysium_test"

trap 'docker compose --profile test rm --stop --force --volumes postgres-test >/dev/null 2>&1' EXIT

docker compose --profile test up --detach --wait postgres-test
bun run db:migrate
RUN_DATABASE_TESTS=1 bun run --cwd packages/backend test

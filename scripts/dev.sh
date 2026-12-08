#!/usr/bin/env bash
set -euo pipefail

docker compose up --detach --wait postgres
DATABASE_URL="postgresql://postgres:localpassword@$(docker compose port postgres 5432)/myapp" bun run db:migrate
exec bun run dev:web

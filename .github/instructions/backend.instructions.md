---
applyTo: "packages/backend/**,packages/contracts/**"
paths:
  - "packages/backend/**"
  - "packages/contracts/**"
---

# Backend and contracts

Repo-wide rules (module layout, contracts, `auth: true`, ownership and 404, `status()` errors, env, migrations) are in `AGENTS.md`; this file adds what only these packages need.

- `ID` params use `postIdParams` (`z.coerce.number<number>()`, bounded to Postgres `integer`, 1 – 2 147 483 647); params and query parse strings, so they use `z.coerce` with an explicit input type to keep Eden typed; list endpoints bound `limit` and `offset`.
- Tests use the dummy env values from `test/setup.ts`. An ownership test seeds two users and asserts the other one gets 404 / no row on get, update, delete and list, against the real DB (`RUN_DATABASE_TESTS=1`).

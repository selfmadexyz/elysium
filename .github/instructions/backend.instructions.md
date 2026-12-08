---
applyTo: "packages/backend/**,packages/contracts/**"
paths:
  - "packages/backend/**"
  - "packages/contracts/**"
---

# Backend and contracts

- A feature module is `index.ts` (Elysia routes, Zod validation, per-status `response`), `service.ts` (Drizzle queries and business rules) and `model.ts` (Elysia models and backend-only schemas). No query in `index.ts`, no HTTP concern in `service.ts`.
- Request/response schemas shared with the web live in `packages/contracts/src/`; contracts depend only on `zod`, and the web forms validate with the same schemas.
- Keep Eden inference intact through the exported `App` type: routes declare `response`, errors use the shared `'error'` model.
- A private route uses `auth: true` and takes identity from the resolved `user`. Ownership queries keep both the record ID and the `authorId` predicate; the service returns `undefined` for a not-owned row and the route answers `status(404, …)`.
- Expected failures are `status(4xx, { error, message })` returned (or thrown from a helper) by the route and declared in its `response`; a thrown one is not checked against `response`, so it must carry `{ error, message }`; unexpected ones are plain throws, which `onError` answers with a 500 masked in production. Never return a 5xx from a route: it would skip that masking.
- `ID` params use `postIdParams` (`z.coerce.number<number>()`, bounded to Postgres `integer`, 1 – 2 147 483 647); params and query parse strings, so they use `z.coerce` with an explicit input type to keep Eden typed; list endpoints bound `limit` and `offset`.
- Env changes update `src/env.ts` and `.env.example` together; tests use the dummy values from `test/setup.ts`.
- Schema changes ship a generated migration in `drizzle/`; never rewrite an applied one or run `db:push` on a shared database.
- Backend tests use `bun test`. An ownership test seeds two users and asserts the other one gets 404 / no row on get, update, delete and list, against the real DB (`RUN_DATABASE_TESTS=1`).

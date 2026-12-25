# Rune architecture

[Quick start](../README.md#quick-start) · [Configuration](#configuration) · [Commands](#commands) · [Deployment](deployment.md) · [Troubleshooting](troubleshooting.md)

TanStack Start serves React pages and forwards `/api/*` requests to Elysia in the same Bun process. The [API adapter](../packages/web/src/routes/api.$.ts) calls `app.fetch(request)` directly. Only the backend talks to PostgreSQL.

## How posts work

A post has two contracts. The form describes what an author can write. The response describes what the server can return. For example, the client can read `authorId`, but only the server can assign it.

### From the form to PostgreSQL

1. The [create](../packages/web/src/components/posts/create-post-dialog.tsx) and [edit](../packages/web/src/components/posts/edit-post-dialog.tsx) dialogs validate both fields with [`createPostSchema`](../packages/contracts/src/posts.ts). The title accepts 1–255 characters and the body accepts 1–20,000.
2. The [Elysia routes](../packages/backend/src/modules/posts/index.ts) validate the request again. `POST /api/posts` requires both fields. `PUT /api/posts/:id` uses `updatePostSchema`, a partial version that requires at least one field.
3. [Better Auth middleware](../packages/backend/src/modules/auth/middleware.ts) resolves the session. The [service](../packages/backend/src/modules/posts/service.ts) sets `authorId` from the session on create and scopes every list, read, update and delete to that user.

A request without a session gets `401`. A missing post and another author's post both return `404`. The [page guard](../packages/web/src/routes/_authenticated.tsx) redirects visitors to sign in. The API enforces ownership on every request.

### From PostgreSQL to React

The [Drizzle table](../packages/backend/src/database/schema.ts) defines the stored row. The [backend model](../packages/backend/src/modules/posts/model.ts) derives a Zod validator for the fields the API returns.

```ts
export const postSchema = createSelectSchema(postsTable).pick({
  id: true,
  title: true,
  body: true,
  authorId: true,
});
```

The service uses the same four columns for `.select()` and `.returning()` when it returns posts. TypeScript checks the column list against the keys of `PostResponse`. A new database column stays private until you include it in both the schema and the query.

Elysia validates the response for each route. The [Eden client](../packages/web/src/lib/client.ts) imports only the backend's `App` type. The [posts hook](../packages/web/src/hooks/posts.ts) extracts one item from the successful list response.

```ts
export type PostResponse = Treaty.Data<typeof client.api.posts.get>[number];
```

This works without an API code generation step. The browser can import the shared Zod inputs without pulling in the database schema or Drizzle.

The list orders posts by descending ID. The API accepts a `limit` of 1–100 (default 20) and a nonnegative `offset`. The hook requests 21 rows and displays 20 so it can tell whether another page exists. A successful mutation invalidates the `['posts']` query prefix. TanStack Query refetches active pages.

### Changing the contract

| Change | Where to edit |
| --- | --- |
| Add an internal column | Update the table and commit a reviewed migration. Leave the response fields unchanged. |
| Expose a stored field | Add it to the model's `.pick()` and the service's `postColumns`. Check the inferred type in the web hook. |
| Let users edit a field | Add the input rule to the shared Zod schema, then update the form and service. |
| Raise the title limit | Change both the Zod input limit and the `varchar(255)` column. Generate and review the migration. |

Run `bun run typecheck` and check the [model tests](../packages/backend/test/posts-model.test.ts) and [database tests](../packages/backend/test/posts-service.integration.test.ts). Inspect the local [OpenAPI schema](http://localhost:3000/api/swagger/json) to see what clients can send and receive.

## Runtime and rendering

| Location | Responsibility |
| --- | --- |
| [Web routes](../packages/web/src/routes/) | Pages, metadata, authentication redirects and API dispatch |
| [Router](../packages/web/src/router.tsx) | A fresh router and QueryClient per invocation, mutation feedback and invalidation |
| [Web helpers](../packages/web/src/lib/) | Eden, auth clients, server session reads and SEO |
| [Query hooks](../packages/web/src/hooks/) | Client data access and mutation metadata |
| [Shared contracts](../packages/contracts/src/) | Browser-safe Zod input schemas and inferred request types |
| [Elysia app](../packages/backend/src/app.ts) | API registration, CORS, logging and errors without opening a socket |
| [Feature modules](../packages/backend/src/modules/) | Routes in `index.ts`, validation in `model.ts` and queries in `service.ts` |
| [Migrations](../packages/backend/drizzle/) | Reviewed SQL and Drizzle migration metadata |

The production build pre-renders `/` and `/get-started`. The browser renders `/posts` after the session check. The [server session helper](../packages/web/src/lib/auth-server.ts) and auth middleware forward renewed cookies. Each request gets its own router and query cache. API responses and server-rendered HTML use `Cache-Control: no-store`.

See [rendering and SEO](rendering.md) for page-level choices and [HTTP and caching](deployment.md#http-and-caching) for asset policies. The [standalone backend](../packages/backend/src/index.ts) on port 3001 is optional for local debugging.

## Configuration

The [backend environment](../packages/backend/src/env.ts) validates runtime settings when the API loads. Start with [the backend example](../packages/backend/.env.example) and [the web example](../packages/web/.env.example).

The [quick start](../README.md#quick-start) loads the backend file from the repository root before Bun switches to `packages/web`. Setting `PORT=3000` keeps the app on the same origin as the auth callbacks. The backend example uses port 3001 for the standalone API.

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Local Compose uses `postgresql://postgres:localpassword@localhost:5434/myapp`. |
| `BETTER_AUTH_SECRET` | Generate a unique secret with `openssl rand -base64 32`. The example value and secrets shorter than 32 characters fail validation. |
| `BETTER_AUTH_URL`, `APP_URL` | Auth base URL and allowed web origin. Set both to `http://localhost:3000` locally. Use HTTPS for non-local production origins. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Required values. The example placeholders work for email sign-up. Google sign-in needs real credentials. |
| `NODE_ENV`, `PORT` | The environment defaults to `development`. The standalone API defaults to port 3001. |
| `EMAIL_TRANSPORT` | Defaults to `console` outside production and `smtp` in production. The example explicitly selects `console`. |
| `EMAIL_FROM`, `SMTP_URL` | SMTP requires a sender and a connection URL. URL-encode special characters in credentials. |
| `LOG_LEVEL`, `OTEL_SERVICE_NAME` | Choose `debug`, `info` (default), `warn` or `error`. The service name defaults to `elysium`. |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` | The generic endpoint gets `/v1/logs` appended. The logs endpoint takes precedence and uses the supplied URL. |
| `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_LOGS_HEADERS` | Optional secret headers as comma-separated, URL-encoded `key=value` pairs. Logs-specific headers take precedence. |

The web build reads `VITE_SITE_URL` for canonical and social URLs. Its local value is `http://localhost:3000`. Rebuild after changing it. Treat all `VITE_*` values as public. Keep secrets in the backend runtime environment. Building public pages requires no database or auth credentials.

### Accounts and email

[Better Auth](../packages/backend/src/modules/auth/auth.ts) sends a verification link on email sign-up and on sign-in attempts with an unverified address. Opening it signs the user in. Existing unverified accounts follow the same flow. For local Google sign-in, register `http://localhost:3000/api/auth/callback/google` with the provider.

- `/forgot-password` sends a link to `/reset-password`. Resetting the password revokes existing sessions.
- On `/account`, users can rename themselves, change their password or request deletion. Changing the password signs out other sessions. Confirming deletion removes the user, sessions and posts.
- Verification, reset and deletion links expire after one hour.

The [mail transport](../packages/backend/src/lib/email.ts) sends [templates](../packages/backend/src/modules/auth/emails.ts) in the background and logs delivery failures. Local console delivery prints the message and link in the server terminal. In production, console mode drops mail and logs a warning. Configure SMTP with a verified sender domain before launch. A local mail catcher such as Mailpit can listen at `smtp://localhost:1025`.

### Logs and errors

The [logger](../packages/backend/src/lib/logger.ts) writes readable local logs and JSON in production. API access logs record the method, route pattern, status and duration. Keep request bodies, raw URLs, cookies and credentials out of logs. Local console email includes live verification links, so keep development logs private.

Elysia returns `400` for parsing and validation errors. Unexpected failures produce `500` responses. Production hides validation details and internal error messages. The [web client](../packages/web/src/lib/api.ts) turns API errors and missing response data into exceptions for the UI.

Set an OTLP endpoint to export logs in batches over HTTP. Export is disabled in tests. Unexpected errors and uncaught exceptions include exception details when available. Use severity `ERROR` for alerts.

## Commands

Run these scripts from the repository root. See [package.json](../package.json) for the complete list.

| Command | Purpose |
| --- | --- |
| `bun run hooks` | Install the pre-push hook once per clone. |
| `PORT=3000 bun --env-file=packages/backend/.env run dev` | Start Compose PostgreSQL, wait for readiness, apply migrations and run the app. |
| `PORT=3000 bun --env-file=packages/backend/.env run dev:web` | Run the integrated app against an existing database. |
| `bun run dev:backend` | Run Elysia separately on port 3001. |
| `bun run db:up` / `bun run db:stop` | Start or stop PostgreSQL while keeping the data volume. |
| `bun run db:reset` | **Permanently delete the local database volume.** |
| `bun run db:generate` / `bun run db:migrate` | Generate SQL from schema changes or apply committed migrations. |
| `bun run lint` / `bun run lint:comments` | Run Biome and check added comments. |
| `bun run typecheck` | Check the harness, contracts, backend and web packages. |
| `bun run test` | Run harness and package tests. |
| `bun run test:integration` | Run backend tests against a disposable PostgreSQL instance. |
| `bun run build` | Build the Start/Nitro server and type-check the web app. |
| `bun run test:e2e` | Run Playwright against the built server. |
| `bun run image:migrate` / `bun run image:migrate:run` | Build the migration image or run it against local Compose PostgreSQL. |
| `bun run audit` | Check production dependencies for high and critical advisories. |

Check the running app with `curl --fail http://localhost:3000/api/health`. [Swagger](http://localhost:3000/api/swagger) is available in development.

For browser tests, export `E2E_DATABASE_URL` with the URL of a **disposable** database named `elysium_test` or `elysium_e2e`. The integration command removes its own database on exit. [Test setup](troubleshooting.md#tests-fail-before-running) covers database and port issues.

```bash
DATABASE_URL="${E2E_DATABASE_URL:?Set a disposable test database URL}" bun run db:migrate
bun run build
bunx playwright install chromium
bun run test:e2e
```

The browser suite covers public HTML and metadata, hydration, auth redirects, session renewal and paginated post operations. Verify Google OAuth separately with a configured provider.

## Upgrades and deployment

Rune was originally published as Elysium. Existing installations keep the `@elysium/*` packages, image names, PostgreSQL volume and default telemetry name. Read the [database compatibility notes](troubleshooting.md#postgresql-does-not-start) before reusing an old volume.

After a table change, run `bun run db:generate`, review the SQL and commit the schema and migration together. [Migration 0002](deployment.md#existing-posts-and-migration-0002) requires a reviewed ownership backfill for existing posts.

Upgrade Bun, TanStack, Vite, Tailwind and Better Auth together where their versions depend on one another. Check the root dependency overrides when upgrading. The `esbuild` override exceeds Drizzle Kit's declared range. Retest migration generation before removing it. Nitro 3 is currently a beta dependency.

The repository builds web and migration images. You choose the deployment environment. Replace the sample posts and branding, define access and recovery policies, configure mail, review rate limits, and verify backups and monitoring before launch.

[Deployment guide](deployment.md) · [Agent instructions](../AGENTS.md) · [Review checklist](../REVIEW.md)

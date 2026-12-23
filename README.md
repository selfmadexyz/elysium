<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/banner.webp">
  <img src="./assets/banner.gif" width="100%" alt="Rune — React and Elysia on Bun.">
</picture>

# Rune

A Bun-first TypeScript starter with React 19, TanStack Start/Query/Form, Elysia, Better Auth, Drizzle and PostgreSQL. Public pages generate HTML for SEO; private screens can stay client-rendered. One server serves the web application and `/api/*` on the same origin.

The posts example provides authenticated, owner-scoped CRUD. Replace its domain and branding for your product; tenant permissions, email delivery, abuse controls and production operations remain application work.

Rune was originally published as Elysium. Existing installations keep their `@elysium/*` packages, container image names, PostgreSQL volume and telemetry service name.

## Quick start

Install [Bun 1.4.4](https://bun.sh/), [Docker with Compose v2](https://docs.docker.com/get-docker/) and OpenSSL, then start Docker.

```bash
git clone https://github.com/selfmadexyz/rune.git
cd rune
bun install --frozen-lockfile
bun run hooks
cp packages/backend/.env.example packages/backend/.env
cp packages/web/.env.example packages/web/.env
openssl rand -base64 32
```

Put the generated secret and local connection values in `packages/backend/.env`:

```env
PORT=3001
DATABASE_URL=postgresql://postgres:localpassword@localhost:5434/myapp
BETTER_AUTH_SECRET=<generated value>
BETTER_AUTH_URL=http://localhost:3000
APP_URL=http://localhost:3000
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

The example secret is rejected. OAuth placeholders allow email/password development; Google sign-in needs real provider credentials and this registered callback:

```text
http://localhost:3000/api/auth/callback/google
```

Set the public canonical origin in `packages/web/.env`:

```env
VITE_SITE_URL=http://localhost:3000
```

```bash
bun run dev
curl --fail http://localhost:3000/api/health
```

`bun run dev` starts PostgreSQL, waits for readiness, applies committed migrations and runs one TanStack Start/Elysia process with the backend environment. Open <http://localhost:3000>; development API documentation is at <http://localhost:3000/api/swagger>.

`bun run db:stop` stops PostgreSQL without deleting its named volume. `bun run db:reset` permanently deletes the local database. For existing installations, read the [database compatibility notes](docs/troubleshooting.md#postgresql-does-not-start) before resetting or upgrading.

## Boundaries and structure

```text
Browser → TanStack Start pages + /api adapter → Elysia → Drizzle → PostgreSQL
                                                └── Better Auth
```

| Location | Responsibility |
| --- | --- |
| `packages/web/src/routes/` | File routes, page UI, metadata and API adapter |
| `packages/web/src/router.tsx` | A new router and QueryClient per invocation |
| `packages/web/src/lib/` | Same-origin Eden/auth clients, server session helper and SEO |
| `packages/web/src/hooks/` | TanStack Query data access |
| `packages/backend/src/app.ts` | Import-safe Elysia application, no listening socket |
| `packages/backend/src/modules/` | HTTP routes (`index.ts`), business/database services and models |
| `packages/backend/drizzle/` | Committed schema migrations |
| `packages/contracts/src/` | Zod request schemas shared by Elysia and TanStack Form |

Start owns routing, rendering and hydration. Elysia validates requests and enforces ownership using the signed-in user.

For posts, the [API model](packages/backend/src/modules/posts/model.ts) uses `createSelectSchema` from `drizzle-zod` to derive the response from the table. It explicitly selects the public fields. The [web hooks](packages/web/src/hooks/posts.ts) infer the response type from Eden. This keeps Drizzle on the server without a code generation step.

Public `/` and `/get-started` pages are explicitly pre-rendered. `/posts` stays client-rendered behind an authentication guard. See [rendering choices](docs/rendering.md) for SSR, generated pages and SPA mode, and [HTTP and caching](docs/deployment.md#http-and-caching) for cache headers.

The default production process embeds Elysia in the web server. `packages/backend/src/index.ts` remains available on port 3001 for isolated local backend development.

## Commands

Every command is a root package script (`bun run` lists them); install from the committed lockfile.

| Command | Purpose |
| --- | --- |
| `bun run dev` | Prepare PostgreSQL, migrate and run the application |
| `bun run dev:web` | Run the application without preparing PostgreSQL |
| `bun run db:up` / `db:stop` / `db:reset` | Start, stop or delete the local PostgreSQL |
| `bun run dev:backend` | Run standalone Elysia for local development |
| `bun run lint` / `bun run typecheck` | Biome and workspace type checks |
| `bun run lint:comments` | Review added comments and reject review annotations |
| `bun run test` | Harness, backend and web unit tests |
| `bun run test:integration` | Backend integration tests in disposable PostgreSQL |
| `bun run build` | Build the Start/Nitro server under Bun and type-check web |
| `bun run db:generate` / `bun run db:migrate` | Generate or apply Drizzle migrations |
| `bun run image:migrate` / `bun run image:migrate:run` | Build or locally run the migration image |
| `bun run audit` | Check production dependency advisories |

For browser tests, build first, install Chromium with `bunx playwright install chromium`, then run `bun run test:e2e`. Set `E2E_DATABASE_URL` to a migrated disposable database named `elysium_test` or `elysium_e2e`; fixtures refuse other names. Coverage includes public HTML/metadata, hydration, auth guards, session renewal and paginated CRUD. Real Google OAuth still needs provider configuration.

After schema edits, run `bun run db:generate`, review the SQL and commit schema and migration together. [Migration 0002](docs/deployment.md#existing-posts-and-migration-0002) needs a reviewed ownership backfill for existing posts.

## Configuration

Backend variables are server runtime configuration, including for the integrated web process:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL; secret |
| `BETTER_AUTH_SECRET` | Unique secret, at least 32 characters |
| `BETTER_AUTH_URL` | Public origin serving `/api/auth/*` |
| `APP_URL` | Allowed application origin |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth application configuration and secret |
| `NODE_ENV` | Runtime mode; defaults to development |
| `PORT` | Standalone API port; defaults to 3001 |
| `EMAIL_TRANSPORT` | `console` (default outside production) logs emails; `smtp` (production default) sends them |
| `EMAIL_FROM`, `SMTP_URL` | Sender such as `App <no-reply@your-domain>` and `smtps://user:password@host:465` (or `smtp://…:587` with STARTTLS); the URL is a secret |
| `LOG_LEVEL` | `debug`, `info` (default), `warn` or `error` |
| `OTEL_SERVICE_NAME` | `service.name` attached to exported logs; defaults to `elysium` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` or `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` | Optional OTLP/HTTP log export; the generic endpoint gets `/v1/logs` appended |
| `OTEL_EXPORTER_OTLP_HEADERS` or `OTEL_EXPORTER_OTLP_LOGS_HEADERS` | Export headers as `key=value` pairs with URL-encoded values; usually holds a secret token |

Production non-local auth/application origins require HTTPS. `VITE_SITE_URL` is public **build-time** configuration for canonical and social URLs; changing it requires a rebuild. Every `VITE_*` value reaches the browser: keep database and auth secrets in runtime configuration. Public pre-render builds do not need a database or backend secrets, while API and session requests do.

## Email

Email/password accounts must verify their address before they can log in. Sign-up sends a verification link, logging in with an unverified address sends a new one, and opening the link signs the user in. `/forgot-password` sends a reset link to `/reset-password`; a reset revokes the user's other sessions. Links expire after one hour. Google accounts arrive verified.

In development, `EMAIL_TRANSPORT=console` prints each message and its link in the server log. In production, use any SMTP provider: verify your sending domain with it, then set `EMAIL_FROM` and `SMTP_URL` (URL-encode special characters in the user and password); startup fails if they are missing. For local testing against a real mailbox, a catcher such as Mailpit on `smtp://localhost:1025` works too. Messages are sent after the auth response and delivery failures are logged as errors. Templates live in `packages/backend/src/modules/auth/emails.ts`.

`/account` lets a signed-in user rename themselves, change their password (signing out other sessions) and delete their account. Deletion sends a confirmation link; opening it deletes the user, sessions and posts.

Existing email/password users created before verification was required will receive a verification link on their next log-in attempt.

## Logs and errors

`@backend/lib/logger` writes structured logs: readable lines in development, JSON lines on stdout/stderr in production. Every API request is logged with its method, route pattern, status and duration; query strings and raw paths are never logged because auth links carry tokens. Unexpected errors (5xx and unknown codes) and uncaught exceptions are logged with `exception.type`, `exception.message`, `exception.stacktrace` and `exception.cause`.

When an OTLP endpoint is set, the same records are also exported in batches over OTLP/HTTP, using the standard OpenTelemetry variables, so any backend that accepts OTLP logs or a self-hosted OpenTelemetry Collector works without code changes. Errors arrive with severity `ERROR`; alert on that in your backend. Export is disabled in tests. Never log request bodies, cookies, tokens or credentials.

## Dependencies and production

Keep the pinned Bun and coupled TanStack/Vite/Tailwind/Better Auth stack aligned when upgrading. Validate types, tests, build, production advisories and containers. Root overrides select patched transitive releases; the `esbuild` override exceeds Drizzle Kit's declared range and should be removed when upstream accepts a patched compatible release. Verify `bun run db:generate` when changing it.

Before deploying, replace sample content and social artwork, define product authorization and recovery policies, and configure backups, observability and abuse protection. Nitro 3 currently uses a beta release. There is no configured staging/production deployment target.

- [Deployment and migration safety](docs/deployment.md)
- [Rendering and SEO](docs/rendering.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Agent rules](AGENTS.md) and [review checklist](REVIEW.md)

## License

[MIT](LICENSE)

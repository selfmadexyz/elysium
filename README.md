<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="./assets/banner.webp">
  <img src="./assets/banner.gif" width="100%" alt="Rune — React and Elysia on Bun.">
</picture>

# Rune

A full-stack TypeScript starter for **React 19 and Elysia on Bun**.

One server runs TanStack Start and the API on the same origin. Rune includes pre-rendered public pages, Better Auth sessions and a private posts app backed by PostgreSQL.

[Quick start](#quick-start) · [Architecture](docs/architecture.md) · [Deployment](docs/deployment.md) · [Troubleshooting](docs/troubleshooting.md)

## End-to-end type safety

Choose which columns the API returns. React infers their types through Eden without code generation. Drizzle stays on the server.

| Layer | How posts work |
| --- | --- |
| [Drizzle](packages/backend/src/database/schema.ts) | Defines the PostgreSQL table and its constraints. |
| [`drizzle-zod`](packages/backend/src/modules/posts/model.ts) | Derives the response schema from selected columns. |
| [Zod](packages/contracts/src/posts.ts) | Shares input rules between TanStack Form and the API. |
| [Elysia](packages/backend/src/modules/posts/index.ts) | Checks the session and validates requests and responses. |
| [Eden](packages/web/src/lib/client.ts) | Infers the client from the Elysia app type. |
| [TanStack Query](packages/web/src/hooks/posts.ts) | Fetches typed posts and refreshes the list after edits. |

The posts hook infers the type of a single post from `GET /api/posts`.

```ts
export type PostResponse = Treaty.Data<typeof client.api.posts.get>[number];
```

[Follow a post from form to database and back](docs/architecture.md#how-posts-work)

## Quick start

Install [Bun 1.5.0](https://bun.sh/), [Docker with Compose v2](https://docs.docker.com/get-docker/) and OpenSSL. Start Docker, then run these commands in Bash.

```bash
git clone https://github.com/selfmadexyz/rune.git
cd rune
bun install --frozen-lockfile
bun run hooks
cp packages/backend/.env.example packages/backend/.env
cp packages/web/.env.example packages/web/.env
openssl rand -base64 32
```

Replace `BETTER_AUTH_SECRET` in `packages/backend/.env` with the generated value. Keep the Google placeholders for local email sign-up.

```bash
PORT=3000 bun --env-file=packages/backend/.env run dev
```

Rune starts PostgreSQL, applies migrations and serves the app. [Sign up](http://localhost:3000/sign-up), open the verification link in your terminal and create your first [post](http://localhost:3000/posts).

[Local API docs](http://localhost:3000/api/swagger) · [Commands](docs/architecture.md#commands) · [Configuration](docs/architecture.md#configuration) · [Rendering](docs/rendering.md) · [MIT license](LICENSE)

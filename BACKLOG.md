# Backlog

One entry per ticket: `- **<title>** — <context: why, where, evidence>. Next: <first concrete action>.` `/forge:start` takes entries from "Now" and marks the one in progress. `/forge:ship-pr` deletes it in the PR's commit when this file is committed (it disappears at merge), or marks it with the PR number when it is gitignored (`/forge:start` prunes it once the PR is merged).

## Now

## Next

- **Log a thrown 5xx status() with a stack** — `onError` passes the `ElysiaCustomStatusResponse` object to `logger.error`, so the record reads `exception.message: "[object Object]"` with no stack (`packages/backend/src/lib/logger.ts:27`) and the throw site cannot be found. No route throws one today. Next: log an `Error` carrying the status as `cause` for a thrown status.
- **Treat response-validation failures as 500** — `code === 'VALIDATION'` in `packages/backend/src/app.ts` also matches Elysia's response validation (`error.type === 'response'`), so a route returning a body that breaks its `response` schema answers 400 with the Zod message, even in production, and logs nothing. The typechecker rejects it inside routes. Next: log it and answer the masked 500.

## Later

- **Verify the E2E runner on Ubuntu 26.04** — Playwright 1.60 failed to install Chromium on that image. Next: test installation and the whole E2E suite with the upgraded Playwright before returning to ubuntu-latest.

- **Give each e2e sign-in its own client IP** — `e2e/auth-posts.spec.ts` draws `X-Forwarded-For` from 250 addresses (`clientIp()`), so two flows can share Better Auth's 3-sign-ins-per-10-s bucket and fail with a 429, the same flake the backend tests had (#59). Next: generate addresses the way `packages/backend/test/client-ip.ts` does.
- **Turn on GitHub reviewers and required checks** — instruction files alone do not activate Copilot code review, Claude Code Review or branch protection on `main` (see `docs/deployment.md#github-setup`). Next: configure the reviewer integrations and a ruleset requiring the CI jobs.
- **Define hosting and rollback** — there is no staging or production target, so deploy hooks and release promotion have nothing to point at. Next: choose the hosting platform and write its migration order and rollback steps.
- **Share the password length limits** — 14–128 characters is written twice, in `packages/web/src/lib/validations.ts` (`passwordSchema`) and `packages/backend/src/modules/auth/auth.ts` (`minPasswordLength`, `maxPasswordLength`), so the form and Better Auth can drift apart. Next: export the two limits from `packages/contracts` and read them in both places.
- **Pin the Forge plugin version** — `.claude/settings.json` enables the plugin without a version pin, so a Forge release changes how agents commit and push here with no diff in this repo. Next: pin the marketplace source to a tag once Forge publishes tagged releases.

## Ideas

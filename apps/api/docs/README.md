# API Guide

The API is a NestJS HTTP service. Root setup and workspace commands are documented in the [repository README](../../../README.md); cross-app request flow is summarized in the [project context](../../../.github/project-context.md).

## Structure

- [`src/main.ts`](../src/main.ts) creates the Nest application and listens on `PORT`, then `API_PORT` (default `3001`). Vercel supplies `PORT`.
- [`src/app.module.ts`](../src/app.module.ts) is the root module and composes controllers and providers.
- [`src/auth/`](../src/auth) holds the session check: `AuthModule` registers a global `AuthGuard`, `AuthService` validates the session, and `@Public()` and `@CurrentUser()` are the decorators routes use.
- Controllers define HTTP routes and delegate application behavior to providers or services.
- Services hold application behavior that should not be coupled to HTTP transport.
- `src/**/*.spec.ts` contains unit tests; `test/` contains HTTP integration tests.

The current baseline exposes a public `GET /`, which returns `Hello World!`, and a protected `GET /me`, which returns the signed-in user. The web app exposes this backend through its runtime `/api` proxy, but Nest receives the path without that prefix. On Vercel, `api` is an internal NestJS service with no public rewrite; `web` calls it using its `API_URL` binding. The proxy makes every route reachable from the internet, so the API authenticates requests itself.

## Authentication

Every route requires a signed-in user unless it is marked `@Public()`. The web app owns sign-in, sign-up and the `/api/auth/*` routes. The API only validates the session cookie it receives:

- `AuthGuard` (global, via `APP_GUARD`) reads the `Cookie` header forwarded by the web proxy and asks `AuthService` for the user. A missing or invalid session returns `401`.
- Requests without a session cookie return `401` without touching the database. Other failures, such as an unreachable database, are not turned into `401` and surface as `500`.
- `@Public()` on a method or a controller opts it out. Use it only for routes that are meant to be open to anyone.
- `@CurrentUser()` injects the signed-in user (`id`, `name`, `email`, `image`, `emailVerified`) into a handler. The session token is never exposed to handlers.
- `AuthService` creates its Better Auth instance on first use, so public routes still work when auth is not configured.

The API needs `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` with the same values as the web app. Any other option that changes how the session cookie is read (cookie names, prefix, secret) must match [`apps/web/src/lib/auth.ts`](../../web/src/lib/auth.ts), or sessions will stop validating. `pnpm --filter api start:dev` loads the root `.env.local` when it exists. In production, a missing `BETTER_AUTH_URL` makes protected routes fail instead of guessing the host.

In tests, override `AuthService` with a fake that returns a user for a known cookie, as `test/app.e2e-spec.ts` does, so no database is needed.

## Adding an Endpoint

1. Define the HTTP route in an appropriate controller and delegate non-trivial behavior to a service. It is protected by default; add `@Public()` only if it must be open.
2. Register new controllers or providers with the owning Nest module.
3. Add a focused unit test for behavior and an e2e test when the HTTP contract or module wiring needs coverage. Cover the `401` case for protected routes.
4. If the web app consumes the endpoint, use its same-origin `/api/...` path and update any relevant web tests or docs.

Keep the current structure lightweight. Introduce feature modules or additional layers when the application has enough related behavior to justify them, rather than pre-building unused architecture.

## Validation

Run these from the repository root:

```sh
pnpm --filter api test
pnpm --filter api test:e2e
pnpm --filter api lint
pnpm --filter api build
```

Unit and e2e tests use Vitest. E2e tests use Supertest against a Nest application instance, so they can verify the HTTP contract without requiring a separately running server.

## Database migrations

The API's tables (the game catalogue, daily puzzles and attempts; see [the Clue Master plan](../../../docs/plans/clue-master/plan.md)) are created by numbered SQL files in `apps/api/migrations`, applied by `scripts/migrate.mjs` (`pnpm --filter api run db:migrate`, or `pnpm db:migrate` from the root, which runs the Better Auth migration first because the `attempt` table references `"user"`).

- Add a new file named `NNNN_description.sql` with the next number. Never edit a file that has been applied somewhere; add a new one.
- Each file runs in its own transaction and is recorded in `schema_migrations`, so reruns skip it. An advisory lock stops two runs from overlapping.
- Keep changes additive across a release: the previous code keeps running briefly against the new schema (see the release workflow in the README).
- `db:reset` keeps `schema_migrations` and the `game` catalogue (a data reset), because clearing the ledger would re-run migrations on existing tables and the catalogue is slow to import again. The list lives in `apps/web/scripts/reset-guard.mjs`; add new long-lived tables there.

The auth integration test (`test/auth-session.integration-spec.ts`, `pnpm test:integration`) signs a user in with the real web auth config and checks that `AuthService` accepts the resulting session cookie, so a change to the secret, cookie names or base URL on either side fails the test. It needs a Postgres database with the auth schema and is skipped unless `TEST_DATABASE_URL` is set. CI runs it against a Postgres service container. To run it locally, start a throwaway Postgres (for example `docker run -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=auth_test -p 5432:5432 postgres:17-alpine`), then set `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` and `TEST_DATABASE_URL` in the shell, run `pnpm db:migrate`, and finally `pnpm test:integration`. The test only creates and removes its own user, but do not point it at a database you care about.
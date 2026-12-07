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

## Game catalogue import

`pnpm games:import` (`scripts/import-games.mjs`) fills the `game` table. It is built from three parts under `scripts/games-import`:

- **Providers** (`providers/igdb.mjs`) talk to one data source and yield normalised `GameRecord`s (the shape is documented in `lib.d.mts`). They own their rate limiting, retries and image URL format. To add a source, write a provider with `source`, `requiredEnv` and `fetchGames()`, register it in `import-games.mjs`, and add a `toRecord` test.
- **`lib.mjs`** is source-independent: `normaliseName` (the autocomplete column; the API must normalise a player's query the same way), `isAnswerEligible` (every field a clue or screenshot needs, at least three screenshots, popularity at or above the answer cut-off) and `upsertGames` (one statement per page, matched on `(source, source_id)`).
- **`import-games.mjs`** is the command line: options, the database connection and progress output.

For IGDB, `game_type` decides what is imported: main games, remakes, remasters and expanded games are guessable, and only main games and remakes can be the daily answer. Editions (`version_parent`), DLC and the like are skipped. Tests: `test/games-import.spec.ts` (unit, including pagination and retry against a fake API) and `test/games-import.integration-spec.ts` (the upsert against Postgres, run with `TEST_DATABASE_URL`).

The importer's `.d.mts` files exist so the TypeScript tests can import the `.mjs` scripts with types. Update them when you change an exported signature.

The auth integration test (`test/auth-session.integration-spec.ts`, `pnpm test:integration`) signs a user in with the real web auth config and checks that `AuthService` accepts the resulting session cookie, so a change to the secret, cookie names or base URL on either side fails the test. It needs a Postgres database with the auth schema and is skipped unless `TEST_DATABASE_URL` is set. CI runs it against a Postgres service container. To run it locally, start a throwaway Postgres (for example `docker run -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=auth_test -p 5432:5432 postgres:17-alpine`), then set `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` and `TEST_DATABASE_URL` in the shell, run `pnpm db:migrate`, and finally `pnpm test:integration`. The test only creates and removes its own user, but do not point it at a database you care about.
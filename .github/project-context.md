# Project Context

## Overview

This is a pnpm workspace containing a Next.js frontend and a NestJS API. The web app has a landing page and Better Auth authentication (email and password, Google, GitHub) backed by Neon Postgres. The API exposes a public greeting endpoint, a protected `GET /me`, and the daily game routes under `/games` (the Clue Master game; see [the plan](../docs/plans/clue-master/plan.md) for its design and status); a global guard requires a valid Better Auth session on every route not marked `@Public()` or `@OptionalAuth()`. Do not assume a domain model beyond users, sessions and the games tables (`game`, `puzzle`, `attempt`, `guess`) exists. The API serves the game routes, and the web app has the Clue Master page at `/games/clue-master` (linked from the header, the home page and the `/games` hub, which lists `apps/web/src/lib/games/registry.ts`).

See the [README](../README.md) for setup, environment variables, and root commands.

## Runtime Flow

- The frontend is a Next.js App Router application in `apps/web`.
- The API is a NestJS application in `apps/api`; its entry point listens on `PORT`, then `API_PORT`, defaulting to `3001`.
- The Next.js Node.js route handler at `apps/web/src/app/api/[[...path]]/route.ts` proxies `/api` and `/api/*` to `API_URL` at request time. It removes the `/api` prefix, so a browser request to `/api/users` reaches NestJS as `/users`.
- Frontend code should use same-origin paths such as `/api/users`, and make browser-side requests through TanStack Query (the `QueryProvider` in the root layout; fetchers in `src/lib/<feature>/api.ts`, query keys and options in `queries.ts`). Treat `/api` as reserved for the backend proxy. The one exception is `apps/web/src/app/api/auth/[...all]/route.ts`, which serves Better Auth at `/api/auth/*` and takes precedence over the proxy, so NestJS cannot serve a `/auth/*` path.
- The root `vercel.json` defines one project with `web` (Next.js) and `api` (NestJS) services. Only `web` has a public rewrite; `api` stays internal. The web proxy still exposes every backend route publicly, so the API authenticates requests itself.
- The API validates the Better Auth session cookie that the web app issues. The browser's `Cookie` header travels through the proxy, and the API's `AuthGuard` looks the session up in the same Neon database. The API's Better Auth instance only reads sessions: its secret, base URL and any cookie options must match `apps/web/src/lib/auth.ts`, and changing those settings in one app means changing them in the other.
- `web` declares a service binding to `api`, which injects server-only `API_URL` at function runtime. Never configure that variable manually on Vercel or read it at build time or in middleware. A missing binding on Vercel is an explicit error; ordinary local development defaults to `http://localhost:3001`.
- Local environment variables come from one root `.env.local` (template: `.env.example`), read by `next.config.ts` as a fallback after `apps/web/.env.local`, by the `db:*` scripts, and by the API's `start:dev`. On Vercel the variables come from the project settings instead.

## Code Ownership

| Concern                   | Location                                                      | Notes                                          |
| ------------------------- | ------------------------------------------------------------- | ---------------------------------------------- |
| Web routes and page UI    | [`apps/web/src/app`](../apps/web/src/app)                     | App Router pages, layouts, and styles          |
| Web component library     | [`apps/web/src/components/ui`](../apps/web/src/components/ui) | shadcn/ui components and their Storybook stories |
| Web shared utilities      | [`apps/web/src/lib`](../apps/web/src/lib)                     | Shared helpers such as `cn`, plus the Better Auth server (`auth.ts`), client (`auth-client.ts`) and email sender |
| Web auth UI               | [`apps/web/src/components/auth`](../apps/web/src/components/auth) | Sign-in, sign-up and password-reset forms with stories |
| Storybook configuration   | [`apps/web/.storybook`](../apps/web/.storybook)               | Storybook setup for the web component library  |
| Web runtime API proxy     | [`apps/web/src/app/api/[[...path]]/route.ts`](../apps/web/src/app/api/%5B%5B...path%5D%5D/route.ts) | Owns `/api` forwarding over the binding |
| Vercel service routing    | [`vercel.json`](../vercel.json)                               | Service definitions, public routing, and bindings |
| Web app development notes | [`apps/web/docs/README.md`](../apps/web/docs/README.md)       | UI structure, backend requests, and validation |
| API bootstrap and port    | [`apps/api/src/main.ts`](../apps/api/src/main.ts)             | Creates and starts the Nest application        |
| API module composition    | [`apps/api/src/app.module.ts`](../apps/api/src/app.module.ts) | Registers controllers and providers            |
| API session guard         | [`apps/api/src/auth`](../apps/api/src/auth)                   | Global `AuthGuard`, `@Public()`, `@OptionalAuth()`, `@CurrentUser()` and the session lookup |
| API HTTP endpoints        | `apps/api/src/*controller.ts`                                 | Keep transport concerns in controllers         |
| API daily games           | [`apps/api/src/games`](../apps/api/src/games)                 | Clue Master: routes, service, SQL repository and pure game logic (clues, guess rules, stats). Uses the shared Postgres pool in `src/database`. Routes use `@OptionalAuth()`: signed-in users, or an anonymous `cm_anon` cookie. `src/games/images` makes the picture clues (blurred cover, cropped and full screenshot) with `sharp`, served at `/games/images/:token` under HMAC-signed, immutable-cached links; the browser reaches them at `/api/games/images/...` through the proxy |
| API SQL migrations        | [`apps/api/migrations`](../apps/api/migrations)               | Numbered files applied by `apps/api/scripts/migrate.mjs`, after the Better Auth migration |
| Game catalogue import     | [`apps/api/scripts/games-import`](../apps/api/scripts/games-import) | Provider-based importer behind `pnpm games:import` and the **Games import** workflow; it needs Twitch credentials locally and in the GitHub environments, never in Vercel |
| API behavior              | `apps/api/src/*service.ts`                                    | Put reusable application logic in services     |
| API development notes     | [`apps/api/docs/README.md`](../apps/api/docs/README.md)       | Endpoint structure, tests, and validation      |

Keep frontend presentation and routing in the web app, and backend endpoints and server-side behavior in the API. Coordinate changes to the HTTP contract across both apps.

## Tests

- API unit tests use Vitest and live alongside source as `*.spec.ts`; HTTP integration tests live in `apps/api/test` and use the e2e Vitest config. `apps/api/test/auth-session.integration-spec.ts` is the one cross-app test: it imports `apps/web/src/lib/auth.ts`, signs a user in against Postgres and checks the API's `AuthService` accepts that session cookie. It runs only when `TEST_DATABASE_URL` is set (`pnpm test:integration`), which CI provides through a Postgres service container.
- Web tests use two runners. Logic and component tests are Vitest with Testing Library, jsdom and jest-dom, co-located with the code as `*.test.ts(x)` (config in `apps/web/vitest.config.ts`, shared setup in `vitest.setup.ts`). Scripts, the runtime proxy and configuration are tested with Node's built-in test runner in `apps/web/test`. Component stories live next to their components and are built by `build-storybook`.
- Prefer the owning app's test command while iterating, then use the root commands from the README when a change spans apps.
- Pull requests run [`pull-request.yml`](workflows/pull-request.yml): `pnpm lint`, `pnpm test`, and `pnpm test:e2e` in one job, `pnpm test:integration` against a Postgres service container in another, and `pnpm build` plus the web Storybook build in a third. [`db-migrate.yml`](workflows/db-migrate.yml) and [`db-reset.yml`](workflows/db-reset.yml) are manual workflows that migrate and reset the production database. [`staging.yml`](workflows/staging.yml) migrates the `dev` database on every push to `main`, and [`release.yml`](workflows/release.yml) is the only way production is deployed: it verifies `main`, migrates the production database, advances the `production` branch (Vercel's Production Branch) and smoke-tests the live site.

## Keeping This Guide Useful

Update this document when app ownership, request routing, runtime configuration, or test conventions change. Keep setup steps and command details in the README rather than duplicating them here.

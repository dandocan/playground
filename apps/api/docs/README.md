# API Guide

The API is a NestJS HTTP service. Root setup and workspace commands are documented in the [repository README](../../../README.md); cross-app request flow is summarized in the [project context](../../../.github/project-context.md).

## Structure

- [`src/main.ts`](../src/main.ts) creates the Nest application and listens on `PORT`, then `API_PORT` (default `3001`). Vercel supplies `PORT`.
- [`src/app.module.ts`](../src/app.module.ts) is the root module and composes controllers and providers.
- [`src/auth/`](../src/auth) holds the session check: `AuthModule` registers a global `AuthGuard`, `AuthService` validates the session, and `@Public()`, `@OptionalAuth()` and `@CurrentUser()` are the decorators routes use.
- [`src/games/`](../src/games) is the daily games feature (see "Daily games" below) and [`src/database/`](../src/database) provides the shared Postgres pool it uses.
- Controllers define HTTP routes and delegate application behavior to providers or services.
- Services hold application behavior that should not be coupled to HTTP transport.
- `src/**/*.spec.ts` contains unit tests; `test/` contains HTTP integration tests.

The baseline exposes a public `GET /`, which returns `Hello World!`, a protected `GET /me`, which returns the signed-in user, and the `/games/*` routes below. The web app exposes this backend through its runtime `/api` proxy, but Nest receives the path without that prefix. On Vercel, `api` is an internal NestJS service with no public rewrite; `web` calls it using its `API_URL` binding. The proxy makes every route reachable from the internet, so the API authenticates requests itself.

## Authentication

Every route requires a signed-in user unless it is marked `@Public()` or `@OptionalAuth()`. The web app owns sign-in, sign-up and the `/api/auth/*` routes. The API only validates the session cookie it receives:

- `AuthGuard` (global, via `APP_GUARD`) reads the `Cookie` header forwarded by the web proxy and asks `AuthService` for the user. A missing or invalid session returns `401`.
- Requests without a session cookie return `401` without touching the database. Other failures, such as an unreachable database, are not turned into `401` and surface as `500`.
- `@Public()` on a method or a controller opts it out. Use it only for routes that are meant to be open to anyone, and that never need to know who is calling.
- `@OptionalAuth()` is for routes that work for everyone but behave differently for signed-in users. A valid session attaches the user to the request; otherwise the request continues as anonymous instead of failing with `401`. The game routes use it.
- `@CurrentUser()` injects the signed-in user (`id`, `name`, `email`, `image`, `emailVerified`) into a handler. The session token is never exposed to handlers. On `@OptionalAuth()` routes it may be `undefined`.
- `AuthService` creates its Better Auth instance on first use, so public routes still work when auth is not configured.

The API needs `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` with the same values as the web app. Any other option that changes how the session cookie is read (cookie names, prefix, secret) must match [`apps/web/src/lib/auth.ts`](../../web/src/lib/auth.ts), or sessions will stop validating. `pnpm --filter api start:dev` loads the root `.env.local` when it exists. In production, a missing `BETTER_AUTH_URL` makes protected routes fail instead of guessing the host.

In tests, override `AuthService` with a fake that returns a user for a known cookie, as `test/app.e2e-spec.ts` does, so no database is needed.

## Daily games

The first game is **Clue Master** (design and rationale: [the plan](../../../docs/plans/clue-master/plan.md)). One mystery game per UTC day; a player starts with one clue and every wrong guess or skip unlocks the next, up to 11 clues (genres and modes, release year, platforms, developer, publisher, themes and perspective, series, a redacted description, then a blurred cover, a cropped screenshot and the full screenshot). There are 11 guesses.

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /games/search?q=` | public | Autocomplete: up to 8 `{id, name, year}`. Cacheable for a minute. Needs at least two characters. |
| `GET /games/clue-master/today` | optional | Today's state: the clues earned so far, guesses, status, and once finished the answer and everyone's results. Never cached (`private, no-store`). |
| `POST /games/clue-master/today/guess` | optional | Body `{position, gameId}` or `{position, skip: true}`. `position` is the guess number the client believes it is making. Returns the new state; `409` if the client is out of date (already used, finished, or the game was already guessed), `400` for a bad body or unknown game. |
| `GET /games/clue-master/stats` | optional | Personal stats (played, wins, win rate, streaks, guess distribution) and, once the player has finished, today's results. |
| `GET /games/images/:token` | public (signed token) | A processed picture: the blurred cover, the cropped screenshot or the full screenshot. See "Pictures" below. |

How it works:
- **Who is playing.** A signed-in user is identified by their session. Anyone else gets an anonymous id in an `httpOnly`, `SameSite=Lax` cookie (`cm_anon`, `Secure` on Vercel or an https base URL), set only when they make their first guess; looking at the page sets nothing. When a request has both a session and an anonymous cookie, the anonymous attempts move to the account (the account's own attempt wins for a puzzle both played), and the cookie is cleared.
- **No answer or locked clue is ever sent.** `buildState` in `clue-master.service.ts` is the only place a response is assembled. It takes the clues from `buildClues` and cuts them to what `revealedClues` allows. Picture clues carry a `stage` and a signed `url`, and the URL is only created for a clue the player has earned. `test/games.e2e-spec.ts` checks, for every number of wrong guesses, that the response contains no secret (including picture links) before its clue unlocks.
- **Guesses are idempotent.** `position` makes a double click or retry harmless: only one request can claim a guess number. The check runs under a row lock on the attempt (`GamesRepository.recordGuess`), using the pure `evaluateGuess` rules.
- **The puzzle is created on first request** each UTC day (unless one was made ahead of time), by the Postgres function `create_puzzle(mode, date)` from migration `0002`. It picks a random answer-eligible game not used in the last 365 days (a puzzle already scheduled for a later date counts as used), falls back to any answer when all have been used, and is guarded by the unique `(mode, puzzle_date)` key, so concurrent calls produce exactly one puzzle. The pick lives in that one function so the API and the scheduled job (item 7b) cannot disagree about it. Its tests (`test/create-puzzle.integration-spec.ts`) run it against private copies of the two tables in a throwaway schema. With no catalogue the routes answer `503`.
- **Search** normalises the query with `normaliseName`, which must stay identical to the importer's (a test compares them), then ranks exact, prefix and word-prefix matches by popularity, and fuzzy trigram matches by similarity.
- **Clues** use fallbacks when data is missing (for example a series equal to the title, which would give the answer away, is skipped), so every game has a full ladder of distinct clues. The description hides the title, its subtitle, its distinctive words and alternative names behind a fixed-length block.
- The first puzzle date (for puzzle numbers) is `FIRST_PUZZLE_DATE` in `puzzle-date.ts`.

### Pictures

The last three clues are pictures (`src/games/images`). The pictures are made on the server, never hidden with CSS, so there is nothing to recover in the browser.

- **Links.** A picture clue's `url` is `/api/games/images/<puzzle id>.<stage>.<signature>`, ready for an `<img>` (the `/api` prefix is the web proxy). The signature is an HMAC of the puzzle id and stage, keyed from `BETTER_AUTH_SECRET` (nothing new to configure; without it, local development uses a fixed key, and any deployment refuses to sign). Only someone who was given a link can fetch that picture, and a link for one stage cannot be turned into another. Every player gets the same link for a given puzzle and stage, so a CDN can share one copy. Rotating `BETTER_AUTH_SECRET` invalidates old links; the next state response issues new ones.
- **Cover.** Shrunk to 12 pixels wide, enlarged and blurred (`COVER_PIXELS`, `COVER_BLUR` in `image-processing.ts`). Enlarging before blurring cannot be undone the way a plain blur can. The result is about 5 KB.
- **Cropped screenshot.** A window showing about 30% of the frame at a position seeded from the puzzle id. It takes the most detailed of six seeded candidates, so it is not a plain sky or a black corner. The same screenshot (also chosen from the puzzle id) is used for the full picture.
- **Full screenshot.** The same screenshot at up to 1280 px wide.
- **Source and safety.** Pictures are fetched from the stored URLs, only from `images.igdb.com` over https, with no redirects, an 8 second limit and an 8 MB limit (`image-fetcher.ts`). `sharp` is loaded on first use, so if it ever fails to load only the pictures break, not the API. A failure is a `502` with no detail.
- **Caching.** Success responses are `public, max-age=31536000, s-maxage=31536000, immutable`, set in the handler after the picture is ready. Do not use `@Header` for this: Nest applies it before the handler, so error responses would be cached for a year too. The service also keeps the last 24 pictures in memory and shares one download between simultaneous requests. Rendering takes about 200 to 500 ms; a repeat takes a few milliseconds.
- **Known limitation.** IGDB screenshots can be promotional and show the game's logo, which would give the title away early. Nothing detects that; review the answer pool if it matters.

Tests: pure logic in `src/games/*.spec.ts` and `src/games/images/*.spec.ts` (the picture tests generate real images with `sharp`); the HTTP contract with an in-memory repository (`test/fake-games-repository.ts`) and a stubbed image source in `test/games.e2e-spec.ts`; the SQL (concurrency, locking, claiming, history, search) in `test/games-repository.integration-spec.ts`, which needs `TEST_DATABASE_URL`. `http-testing/games-manual-test.http` has requests for trying it by hand.

## Adding an Endpoint

1. Define the HTTP route in an appropriate controller and delegate non-trivial behavior to a service. It is protected by default; add `@Public()` only if it must be open, or `@OptionalAuth()` if it serves signed-in and anonymous callers.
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

## Scheduling puzzles

`pnpm games:schedule` (`scripts/schedule-games.mjs`, logic in `scripts/games-schedule/lib.mjs`) works on the `puzzle` table through `DATABASE_URL_UNPOOLED`, like the importer. It needs the migrations applied (`pnpm db:migrate`). Dates are UTC days.

- `pnpm games:schedule [--days 14]` creates the missing puzzles from today through `--days` days ahead (so 15 days by default), in date order, through the database's `create_puzzle()` function: the same pick the API makes when a puzzle is missing. Puzzles that already exist are left alone, so repeating it is safe and a run that finds everything in place does nothing.
- `pnpm games:schedule --list [--days 14]` prints the upcoming puzzles with their answers and how many players have started each. These are spoilers: use it only on your own machine or in a private run.
- `pnpm games:schedule --date 2026-12-20 --game "Portal 2"` sets that day's answer (the game is given by id, slug or exact name; an ambiguous name lists the ids). It is refused for a past date, for a game that cannot be an answer, and for a puzzle that anyone has already started. The puzzle row is locked first and the attempts are counted in a separate statement afterwards, so a player who starts at that very moment is either counted or held off until the override has finished; `test/games-schedule.integration-spec.ts` tests that race. `--date` and `--game` go together and cannot be combined with `--list`.

The **Games schedule** workflow (`.github/workflows/games-schedule.yml`) runs the first form weekly for staging and production, and by hand with a chosen target and number of days; see "Scheduling the daily puzzles" in the [root README](../../../README.md). The script stops with a clear message when the database lacks migration `0002`. The API still creates a missing puzzle on the first request, so a day is never without one.

The importer's `.d.mts` files exist so the TypeScript tests can import the `.mjs` scripts with types. Update them when you change an exported signature.

The auth integration test (`test/auth-session.integration-spec.ts`, `pnpm test:integration`) signs a user in with the real web auth config and checks that `AuthService` accepts the resulting session cookie, so a change to the secret, cookie names or base URL on either side fails the test. It needs a Postgres database with the auth schema and is skipped unless `TEST_DATABASE_URL` is set. CI runs it against a Postgres service container. To run it locally, start a throwaway Postgres (for example `docker run -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=auth_test -p 5432:5432 postgres:17-alpine`), then set `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` and `TEST_DATABASE_URL` in the shell, run `pnpm db:migrate`, and finally `pnpm test:integration`. The test only creates and removes its own user, but do not point it at a database you care about.
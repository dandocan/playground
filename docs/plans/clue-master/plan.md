# Daily games: "Clue Master" (first mode of GameGuessr)

> **Meant to be picked up by a fresh session, possibly on another device.** Re-check the repo before relying on file names, because they may have moved. The "Current status" section below is the source of truth for where the work stands.

## Current status

_Last updated: 2026-12-11._

Pull requests are kept small from here on: about 400 hand-written lines and 10 files at most, one concern each, sequential, never stacked (see "Pull request size" in `.github/copilot-instructions.md` and the `split-into-pull-requests` skill). Item 7 is therefore delivered as the series 7.1 to 7.10 below. Update this table in every PR of the series.

| # | Item | State |
|---|------|-------|
| 1 | Spike: `sharp` on Vercel and IGDB access | **Done.** Findings are in "Spike findings" below (PR #61). |
| 2 | Migration runner and games schema | **Done** (PR #62). Applied to `dev` and production. |
| 3 | `db:reset` and workflow updates | **Done**, folded into PR #62 (reset keeps `schema_migrations` and `game`; all migrate workflows use the root `pnpm db:migrate`). |
| 4 | Catalogue import | **Done** (PR #63). The `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` secrets are in the `staging` and `production` GitHub environments. The **Games import** workflow has run for both targets: 10,829 games each, 1,464 answer-eligible. |
| 5 | Games module in the API | **Done** (PR #69). Search, today, guess and skip, stats, anonymous-to-account claim, optional-auth guard. |
| 6 | Signed processed image endpoint | **Done** (PR #70). Signed links on picture clues, the blurred cover, the cropped and full screenshots, immutable caching. See "Facts from building item 6". |
| 7 | Games hub and Clue Master UI | **Done** as the series below (7.1 to 7.10; the game is live on staging). Needs only the API as it is documented here and in `apps/api/docs/README.md`. |
| 7b | Schedule puzzles ahead (nice to have) | **In progress, before item 9, as three PRs** (decided with the owner on 2026-12-11, who chose the `production` environment with its approval click for the weekly run, and all three PRs): **7b.1** the Postgres `create_puzzle` function (in review, #95), **7b.2** the `games:schedule` script (`--days`, `--list`, override), **7b.3** the weekly workflow and docs. A weekly job creates the next 14 days of puzzles and lets the owner preview or override them; lazy creation stays as the safety net. See "Scheduling puzzles ahead" below. |
| 8 | Remaining tests | Not started; most tests should be written alongside 5 to 7. Items 5 and 6 have theirs in their PRs. |
| 9 | Docs, smoke check, attribution, rollout | Not started. Set `FIRST_PUZZLE_DATE` (`apps/api/src/games/puzzle-date.ts`) to the launch date. |

### Item 7: the web UI as a series of pull requests

Decided with the owner on 2026-12-09: sequential PRs (the next branch starts from `main` after the previous one merges), Vitest plus Testing Library for web component tests, and the first playable version includes everything below. Titles are suggestions. "Reachable" means a user can get there through the UI.

| PR | Title | Scope | Est. size | Reachable | State |
|---|---|---|---|---|---|
| 7.0 | `docs(api): add small-PR guidance to the repository instructions and skills` | Guidance only (instructions, skills, this plan). | ~140 lines | no | **Done** (#71) |
| 7.1 | `chore(web): add Vitest and Testing Library` | Dev dependencies pinned exactly; `vitest.config.ts` (jsdom, `@` alias, `src/**/*.test.{ts,tsx}`); `vitest.setup.ts` (jest-dom, cleanup, jsdom polyfills Radix and cmdk need: `ResizeObserver`, `scrollIntoView`, pointer capture, `matchMedia`); web `test` script runs the Node tests then Vitest; a smoke test on `PasswordInput`; docs. | ~160 | no | **Done** (#72) |
| 7.2 | `feat(web): add the command and popover components` | `shadcn add command popover` (adds `cmdk`), stories. Generated files are excluded from the size. | ~80 + generated | no | **Done** (#73) |
| 7.3a | `feat(web): add the Clue Master API client` | `src/lib/games/`: types (a marked mirror of `apps/api/src/games/types.ts`), `GamesApiError`, typed same-origin client (`getToday`, `submitGuess`, `searchGames`, `getStats`; distinct errors for `409` and `503`, response shape checks). Vitest tests with `fetch` stubbed. Split from the original 7.3, which measured about 725 lines. | ~450 (mostly tests and type declarations) | no | **Done** (#75) |
| 7.3b | `feat(web): add the Clue Master share, countdown and registry helpers` | `share.ts` (spoiler-free share text), `countdown.ts`, `registry.ts` (games list), shared test fixtures, tests. | ~280 | no | **Done** (#76) |
| 7.4 | `feat(web): add the Clue Master clue display components` | `ClueCard`, `ImageClue` (per-stage `alt` that never names the game, skeleton, retry on error), `ClueList` (newest highlighted, one "N more clues to unlock" row), `ClueProgress`; stories; component tests. | ~380 | no | **Done** (#79) |
| 7.5a | `feat(web): add Clue Master guess history and the game search hook` | `GuessHistory` (oldest first, skipped guesses shown as such, outcome for screen readers); `useGameSearch` (debounced, at least two characters, cancels stale requests and ignores late answers); stories and tests. Split from the original 7.5. | ~330 | no | **Done** (#82) |
| 7.5b | `feat(web): add the Clue Master game search box` | `GameSearch` (Command in Popover; submits the picked game id, never free text) with Skip, disabled and pending states, built on `useGameSearch()` (which uses TanStack Query itself). Presentational for everything else (props for `onGuess`, `onSkip`, `disabled`, `pending`). | ~350 | no | **Done** (#85) |
| 7.6a | `feat(web): add the Clue Master game state hook` | `useClueMaster` (on TanStack Query: `useQuery(todayQueryOptions())` and a `useMutation` that writes the answer into the query cache; `position = guesses.length + 1`; a `409` refetches quietly; one guess at a time), `describeProgress` and `clueLabel` for the live region, `GameSearch` `triggerRef`, `ClueList` scrolls the newest clue into view; tests. Split from the original 7.6. | ~330 | no | **Done** (#86) |
| 7.6b | `feat(web): add the playable Clue Master page` | `ClueMasterGame` (loading, `503` text, load error with retry, guess box, progress, clues, history, a plain finished notice with the answer, a polite live region, focus returned to the box after a guess, refetch on a persistent image failure), route `/games/clue-master` (a static shell; the puzzle is fetched in the browser); tests; a manual browser check; `project-context.md`. | ~300 | only by URL | **Done** (#87) |
| 7.7a | `feat(web): add the Clue Master result card` | `ResultCard` (answer, "better than N%", the players who finished) with `ResultChart` (one row per number of guesses, text for every row, the player's own row marked), replacing the plain finished notice; stories; tests. The answer's cover is not shown. Split from the original 7.7. | ~280 | only by URL | **Done** (#88) |
| 7.7b | `feat(web): add the Clue Master share button and countdown` | `ShareButton` (clipboard with a visible confirmation and a fallback, using `buildShareText`), `Countdown` (to `nextPuzzleAt`; refetches the state at zero), placed under the result; tests. | ~250 | only by URL | **Done** (#89) |
| 7.8a | `feat(web): add the Clue Master stats panel and sign-in nudge` | `StatsPanel` (played, win rate, streaks, guess distribution; `ResultChart` generalised to take a distribution, a label and what is counted), `SignInNudge` for guests (links to `/sign-in` and `/sign-up`); stories; tests. Not yet shown on the page. Split from the original 7.8. | ~250 | no | **Done** (#90) |
| 7.8b | `feat(web): show Clue Master stats and the nudge to finished players` | `PersonalStats` (fetches `statsQueryOptions()` only when shown; a quiet line on failure) and the nudge for guests, below the result card; tests. | ~150 | only by URL | **Done** (#91) |
| 7.9a | `feat(web): add a safe destination helper for sign-in redirects` | `lib/auth-redirect.ts`: `safeNextPath` (only a plain path on this site: a single leading `/`, no other origin once parsed, dot segments resolved, no `/api` or auth pages, percent-escapes decoded before checking; otherwise `/account`) and `withNext`. Pure and unused until 7.9b. Hostile-input tests, including an exhaustive check over short strings. Split from the original 7.9, which is security-sensitive and so gets its own PR first. | ~200 | no | **Done** (#92) |
| 7.9b | `feat(web): return to the page you came from after signing in` | Sign-in, sign-up and the social buttons use `next` (read with `useSearchParams`) for the callback URL and the redirect; `GuestPage` sends a signed-in visitor there; links between the auth pages carry it; the guest nudge links with `?next=/games/clue-master`; tests. | ~250 | yes (auth pages) | **Done** (#93) |
| 7.10 | `feat(web): add the games hub and navigation` | `/games` hub from the registry, a "Games" header link, a home page link, documentation wrap-up (web guide, README, `project-context.md`, this plan). The feature goes live on staging here. Pull the IGDB attribution in if the hub should credit the source at launch. | ~250 | **yes** | **Done** (#94) |

7.2 and 7.3 do not depend on each other and may swap. Measure each PR with `git diff --stat main...` before opening; if one has outgrown the target, split it and update this table.

UI decisions already made (so an implementer need not ask):
- **Layout:** one column (`max-w-xl`) inside the existing root layout. Guess box on top, then a progress line, then the clues in unlock order, then the history. The newest clue is highlighted and scrolled into view after each guess (instantly when the user prefers reduced motion).
- **Locked clues** are not eleven dimmed placeholders (a change from the original sketch). A progress line (`Clue 4 of 11`, `7 guesses left`, with dots) plus one "7 more clues to unlock" row says the same without a very long page.
- **Fetching:** a static shell and a client fetch of `/api/games/clue-master/today`, because the response is per player and must never be cached, and it keeps `cacheComponents` happy. Same-origin `fetch` carries the `cm_anon` cookie.
- **Accessibility:** a proper combobox (cmdk provides the roles); a polite live region ("Wrong. Clue 5 unlocked: Developer"); focus returns to the box after each guess; every image has an `alt` describing what it is ("Blurred game cover", "Cropped screenshot", "Screenshot"), never the game name; the chart has a text equivalent; nothing relies on colour alone; reduced motion is respected.
- **Share text:** `Clue Master #4`, a row of squares in guess order (🟥 wrong, ⬜ skipped, 🟩 solved), then `4/11` (`X/11` for a loss) and the site address. No clue text, no game name.
- **Errors:** a `409` is silent (refetch); a network error shows an inline message and keeps the typed guess; `503` says there is no puzzle today.
- **Tests:** logic and components use Vitest co-located as `*.test.ts(x)` with explicit imports from `vitest` (no globals); the existing `test/*.test.mjs` Node tests stay. Presentational components take data and callbacks as props, so stories and tests need no network.

State of the world:
- Production and `dev` both have the games schema and the full catalogue. The `/games` routes (items 5 and 6) are merged but reach production only with the next release, and nothing in the web app uses them yet, so nothing is visible to users.
- Twitch credentials exist in the root `.env.local` (local), and in both GitHub environments. They are not in Vercel and must not be added there.
- Slices 7.1 to 7.4 are merged (Vitest and Testing Library, the command and popover components, the API client and helpers in `apps/web/src/lib/games/`, the clue display components in `apps/web/src/components/games/`), as is the `@testing-library/jest-dom` 7.0.1 fix. Slice 7.5a (guess history and the search hook) is merged too. Slices 7.5a and 7.5b (guess history, the search hook and the `GameSearch` box) are merged. The web series 7.1 to 7.10 is merged: the game is linked from the site and live on staging (production waits for the release, see item 9). Now item 7b, scheduled puzzles: 7b.1 (the `create_puzzle` function, API only) is in review (#95). The refactoring detour that moved client-side requests onto TanStack Query (`@tanstack/react-query`) is done (#83 and #84): `QueryProvider`, `lib/query-client.ts`, `lib/games/queries.ts` and `useGameSearch()` as a query. 7.6 and later slices use that query layer.

Facts from building item 6 (the pictures) that the UI relies on:
- **Picture clues now carry a `url`**: `{position, kind: 'image', stage, url}`, where `url` is a ready-to-use path such as `/api/games/images/<puzzle id>.cover.<signature>`. Use it as an `<img src>` as it is; do not build the path yourself. Links appear only with the clue the player has earned. Everyone gets the same link for a puzzle and stage.
- **Image properties** (so the UI can reserve space): the cover is 264 px wide with the cover's own aspect ratio (about 3:4); the crop is up to 640 px wide at the screenshot's aspect ratio (about 16:9); the full screenshot is up to 1280 px wide (about 16:9). All are JPEG. Give the `<img>` an `alt` that says what it shows ("Blurred game cover") and never the game's name. A picture can fail with `502` (source unavailable), so handle `onError` with a retry button.
- **How the pictures are made** and the security properties (HMAC links, host allowlist, no redirects, size and time limits, immutable caching, in-memory cache) are documented in the "Pictures" section of `apps/api/docs/README.md`. Rendering takes 200 to 500 ms the first time; later requests are fast.
- **Known limitation:** IGDB screenshots can be promotional and show the game's logo, which gives the title away early. Nothing detects it. Review answers before launch (item 7b's `--list` makes that easy), or add a manual exclusion list.
- **The answer's `coverUrl`** (sent only after the puzzle is finished) is the plain IGDB cover, not a signed link.
- **Rotating `BETTER_AUTH_SECRET`** invalidates existing picture links; the next state response issues new ones, so the UI should refetch state if an image fails.

Facts from building item 5 (the games module) that later steps rely on:
- **11 clues and 11 guesses**, not 10 (changed while building; the three pictures need three steps). Each wrong guess or skip unlocks the next clue, so the last guess is made with every clue visible. `CLUE_COUNT` and `MAX_GUESSES` live in `apps/api/src/games/clues.ts`. Finished players see all clues. The share text and stats distribution have 11 buckets.
- **Guess requests carry a position**: `POST /games/clue-master/today/guess` takes `{position, gameId}` or `{position, skip: true}`, where `position` is the guess number the client believes it is making. A repeated or stale request gets `409` and changes nothing, so double clicks cannot spend two guesses. The UI must send `position = state.guesses.length + 1` and, on `409`, refetch today's state instead of showing an error.
- **Response shape** (`PuzzleState` in `apps/api/src/games/types.ts`): `status`, `clues` (only earned ones; `kind: 'text'` with `label` and `value`, or `kind: 'image'` with a `stage` of `cover`, `screenshot-crop` or `screenshot-full` and a signed `url`), `guesses`, `totalClues`, `maxGuesses` (so locked placeholders can be drawn), `puzzleNumber`, `nextPuzzleAt`, `signedIn`, and once finished `answer` and `results`. State responses are `private, no-store`.
- **Who is playing:** signed-in users by session, everyone else by an `httpOnly` `cm_anon` cookie created on their first guess (not on viewing). The guard has a new `@OptionalAuth()` decorator for these routes. Signing in claims the anonymous attempts. The Next proxy forwards the `Set-Cookie` correctly (checked through a real web dev server).
- **Image clues (item 6, done):** see "Facts from building item 6". The answer's `coverUrl` is the plain IGDB cover and is only sent after the puzzle is finished.
- **Search** (`GET /games/search?q=`) ranks exact, then prefix, then word-prefix matches by popularity, then fuzzy matches by similarity; about 20 to 40 ms on the full catalogue. It does not search alternative names, so abbreviations ("gta", "ff7") find nothing. Consider matching `alt_names` if players miss that.
- **Stats:** the per-puzzle global results are computed on demand (no 60 second cache); add HTTP caching only if they become slow. "Better than X%" is the share of finished players who lost or needed more guesses, and is null for losers and lone players.
- **Series clue** is skipped when it equals the title (it would give the answer away); fallbacks (title word count, letter count, first letter) keep every ladder complete.
- **Testing without a UI:** `http-testing/games-manual-test.http`. The e2e suite uses an in-memory repository (`apps/api/test/fake-games-repository.ts`) and `apps/api/test/fixtures.ts`.

Facts from building steps 2 to 4 that later steps rely on:
- **Importer decisions:** guessable games are IGDB types 0, 8, 9, 10 with at least 10 ratings. Answers are types 0 and 8 only (remasters are guessable but never the answer), with at least 120 ratings, every clue field present and at least 3 screenshots. These constants live in `apps/api/scripts/games-import`.
- **`game.search_name`** is written by `normaliseName` in `apps/api/scripts/games-import/lib.mjs`. The search endpoint must normalise the player's query with exactly the same function (accents stripped only from the Combining Diacritical Marks block; other marks such as Japanese voiced-sound marks are kept). It has a trigram index (`pg_trgm`), so use `search_name % $1` and `similarity()`. The importer is a plain `.mjs` script, so TypeScript code in `src` cannot import it without moving the function; either duplicate it with a shared test, or move it into `src` and have the script import the compiled copy.
- **Summaries:** about 70% of answer summaries contain the full title, so the redaction clue has to handle full titles, subtitles and abbreviations.
- **Publishers and platforms:** many games list several regional publishers and long platform lists; cap them in the clue. Roughly 100 answers have more than three publishers and about 90 have more than eight platforms. About 200 answers have no franchise, so the franchise clue needs its fallback.
- **Schema:** `attempt` has exactly one of `user_id` or `anon_id` (check constraint), unique per puzzle; `guess` allows null `game_id` for skips and blocks guessing the same game twice. See `apps/api/migrations/0001_games.sql`.
- **Testing database:** integration specs read `TEST_DATABASE_URL` and skip without it. Locally create a temporary Neon branch of `dev` (`neon.cmd branches create --project-id sweet-frost-78708184 --name tmp-<x> --parent dev --no-secrets`), point `TEST_DATABASE_URL` at it, then delete the branch. CI runs them against a Postgres service container after `pnpm db:migrate`. The `pg` driver parses a `date` column as local midnight, so select `release_date::text` in tests.
- **Remember when `dev` data is needed:** `dev` doubles as the staging database and holds the real catalogue, so do not truncate `game`; `pnpm db:reset` already keeps it.

## Keeping this document current

Every session that works on this plan must, before it finishes:
1. Update the "Current status" table and "State of the world" (including the date), and add any new facts a later session needs.
2. Record decisions that change the design in the relevant section, not only in a pull request.
3. Include that update in the same pull request as the work, or open a small docs pull request if the work ended without one. If a session stops mid-item, write down what is done, what is not, and any uncommitted or unmerged branch names.
4. Never leave the status claiming something is done that is not merged.

## Starting a new session

- Read `.github/project-context.md` first. It describes the web/API split and the proxy, and it must be updated when this work changes ownership or test conventions. Then read "Current status" above and start at the first item that is not done.
- Work on one todo at a time, each as its own branch and PR, and keep every PR small: about 400 hand-written lines and 10 files at most, one concern, sequential (the series for item 7 is in "Current status"; for anything else, use the `split-into-pull-requests` skill first). Do not commit or open PRs unless asked.
- Repository conventions that apply: PR titles are `type(app): summary` (for example `feat(api): add games schema`); commits end with the `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>` trailer; pnpm only; Vitest for the API and Node's test runner for the web app; run the narrowest check first, then `pnpm lint`, `pnpm test`, `pnpm build`.
- Secrets never go in chat or in output; scripts read them from `.env.local`. A fresh device needs its own root `.env.local` (copy `.env.example`, or run `pnpm env:sync` for the Vercel-managed values) before anything touching the database can run. `env:sync` does not provide `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET`, which are not in Vercel; they are only needed to run the importer locally, and the user has to add them by hand (the GitHub workflow has its own copies).
- The user's local dev server on port 3000 may be running, so use another port for test servers.
- Known environment facts: Windows with PowerShell 5.1; use `vercel.cmd`, `neon.cmd`; `vercel env add --force` silently no-ops, so use `vercel api -X PATCH` instead (not needed here, since no Vercel variables are added). Neon project `sweet-frost-78708184` has branches `production` and `dev`; create a temporary branch of `dev` for integration tests and delete it afterwards.
- Existing DB tooling to extend: `apps/web/scripts/db-migrate.mjs` (Better Auth migration), `db-reset.mjs` and `reset-guard.mjs`, and the workflows `staging.yml`, `release.yml`, `db-migrate.yml`, `db-reset.yml`, `pull-request.yml`.

## Problem and approach

The site should host several daily games. The first is **Clue Master**: one mystery video game per day. You start with a vague clue, and every wrong guess unlocks the next one, ending with a blurred cover, a cropped screenshot and a full screenshot. After you finish you see how everyone else did.

Decisions already made:
- Anyone can play; progress is tied to an account once signed in.
- Answers come from well-known games only (top ~1,500 by popularity), but the guess box can autocomplete any game in our database.
- v1 launches non-commercial on **IGDB**, with an "Game data from IGDB" credit. Because a commercial version is possible later, the data source is **swappable by design** (see "Going commercial later").

Design principles:
1. **The browser never sees the answer or a locked clue.** Everything is computed on the server from the number of guesses made. Images are blurred and cropped on the server, never with CSS, which cheaters could undo.
2. **Our own database holds the games.** The data source is read only by an import script, never at play time. Autocomplete, clues and stats all hit Postgres.
3. **NestJS owns game rules, Next.js owns screens**, as in the current architecture. The browser calls same-origin `/api/games/...`, and the existing proxy already forwards cookies, `Set-Cookie` and binary bodies, so no proxy changes are expected.

## The game

Eleven clues, eleven guesses. Clue 1 is shown at the start. Each wrong guess (or "Skip") reveals the next clue. A wrong 11th guess means you lose and the answer is revealed. (The original plan said ten; the three pictures need three steps. See "Current status".)

| # | Clue | Notes |
|---|------|-------|
| 1 | Genres and game modes | e.g. "Role-playing, Adventure · Single player" |
| 2 | Release year | |
| 3 | Platforms | At most six, then "and N more" |
| 4 | Developer | At most three |
| 5 | Publisher | At most two. If the same as the developer, shows the series instead |
| 6 | Themes and player perspective | e.g. "Fantasy, Open world · Third person" |
| 7 | Series | Skipped when it equals the title; falls back to the title's word count |
| 8 | Description excerpt | First three sentences, with the title, subtitle, distinctive title words and alternative names replaced by `█████` |
| 9 | Blurred cover | Pixelated and blurred on the server |
| 10 | Partial screenshot | Cropped (~30% of the frame, position seeded per puzzle) |
| 11 | Full screenshot | |

Any text clue whose data is missing falls back to a title-shape clue (word count, letter count, first letter), so the ladder is always complete. The exact order is easy to tune in `apps/api/src/games/clues.ts`.

Rules:
- A guess must be a game picked from autocomplete (an id, not free text), which avoids typo disputes.
- The same game cannot be guessed twice. "Skip" counts as a wrong guess.
- Day boundary is **UTC midnight**, with a countdown to the next puzzle.
- Only games that have every required field (developer, publisher, genres, platforms, release date, summary, cover, at least 3 screenshots) can be answers.

## Architecture

```
Browser ──/api/games/clue-master/*──► Next proxy ──► Nest GamesModule ──► Neon Postgres
   ▲                                                      │
   └──── processed images (HMAC-signed URLs, CDN-cached) ◄┘
                      IGDB ──(import script only)──► Postgres
```

### Identity: signed-in or anonymous
- Signed-in players are identified by their Better Auth session (the API already validates it).
- Anonymous players get an `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie holding a random UUID. It is set by the API on the **first guess only**, so merely loading the page writes nothing.
- When a request has both a session and an anonymous cookie, the API **claims** the anonymous attempts for the user (skipping any puzzle the user already played), then clears the cookie. No Better Auth plugin is needed, so the header, `GuestPage` and `/account` behave as they do today.

### Database (additive SQL migrations in `apps/api/migrations`)
- `schema_migrations(name, applied_at)`: used by a small runner script.
- `game(id uuid, source, source_id, name, slug, search_name, release_date, summary, developers[], publishers[], genres[], platforms[], themes[], game_modes[], perspectives[], franchises[], alt_names[], cover_url, screenshot_urls[], popularity, answer_eligible, imported_at)` with `unique(source, source_id)`. It is denormalised on purpose (clues are just reads) and **source-agnostic**: full image URLs and a `source` column instead of IGDB-specific ids.
- `puzzle(id, mode, puzzle_date, game_id, unique(mode, puzzle_date))`: created lazily on the first request of the day with `INSERT ... ON CONFLICT DO NOTHING`, picking a random eligible game not used in the last 365 days. A missed day cannot break the site. Item 7b adds a weekly scheduled job that creates the next 14 days ahead of time; lazy creation stays as the fallback.
- `attempt(id, puzzle_id, user_id null → "user"(id), anon_id null, status 'playing'|'won'|'lost', guess_count, finished_at)` with a check that exactly one of `user_id`/`anon_id` is set, and unique `(puzzle_id, user_id)` and `(puzzle_id, anon_id)`.
- `guess(attempt_id, position, game_id null, correct)` for skips (`game_id` null).
- Extensions: `pg_trgm` and `unaccent` for fuzzy autocomplete. Both are available on Neon and in the CI `postgres:17-alpine` image.

### API (`apps/api/src/games`, public routes marked `@Public()`)
| Route | Purpose |
|-------|---------|
| `GET /games/search?q=` | Autocomplete: top 8 by name similarity and popularity, returns `{id, name, year}`. Cacheable (`s-maxage`). |
| `GET /games/clue-master/today` | Puzzle number, clues unlocked so far, past guesses, status. After finishing: the answer and stats. Never contains locked clues. |
| `POST /games/clue-master/today/guess` | Body `{position, gameId}` or `{position, skip: true}`, where `position` is the guess number the client believes it is making. Transactional (`SELECT ... FOR UPDATE` on the attempt); a stale or repeated position, a repeated game, or a guess after finishing is `409`. |
| `GET /games/clue-master/stats` | Your stats (played, win %, streaks, distribution) plus today's global distribution. |
| `GET /games/images/:token` | Serves a processed image; see below. |

### Images
- State responses include image URLs only for unlocked stages: `/api/games/images/{puzzleId}.{stage}.{hmac}`. The HMAC key is derived from `BETTER_AUTH_SECRET` (no new secret to manage).
- The endpoint verifies the HMAC, fetches the original from the stored image URL (host allowlist, so it can only reach the configured image CDNs), processes it with `sharp` (cover: shrunk to 12 px wide, enlarged and blurred, which cannot be deconvolved like a plain gaussian blur; screenshot: a seeded crop of about 30% of the frame, chosen for detail among six seeded candidates), and responds with `Cache-Control: public, s-maxage=31536000, immutable`. All players share one processed copy per puzzle and stage. Built in item 6.
- **Risk to check first (done, see "Spike findings"):** `sharp` runs in the deployed Nest service on Vercel, so the image route stays in the API.

### Stats
- Personal: played, wins, win %, current and best streak (consecutive puzzle dates with a win), guess distribution, computed on demand.
- Global per puzzle: distribution of guesses among finished attempts, win rate, player count; computed on demand (no cache yet). The result card shows "Solved in 4 · better than 63% of players".
- Share button copies a spoiler-free emoji line: `Clue Master #42  🟥🟥🟥🟩  4/11`.

### Web (`apps/web`)
- `/games`: hub listing games from a small registry (`src/lib/games.ts`), so future daily games just add an entry. Add a "Games" link to the header and a link from the home page.
- `/games/clue-master`: static shell with a `Suspense` boundary (fits `cacheComponents`) and a client component that loads `/api/games/clue-master/today`.
  - Clue stack: unlocked clues as cards, the newest highlighted, and a progress line with one "N more clues to unlock" row instead of dimmed placeholders for each locked clue.
  - Autocomplete combobox (shadcn `command` + `popover`, which adds `cmdk`), debounced, keyboard accessible, plus a Skip button.
  - Guess history with ✗ marks, result card (answer cover, stats histogram, share, countdown), and a nudge for anonymous players: "Sign in to keep your streak".
- Stories for each new component. `alt` text for images states what is shown, not the game.

## Infrastructure, CI and configuration

| Area | Change |
|------|--------|
| Migrations | `apps/api/scripts/migrate.mjs` runs numbered SQL files in a transaction with an advisory lock. Root `pnpm db:migrate` runs the Better Auth migration **first** (the `attempt` table references `"user"`), then this one. Every place that calls `pnpm --filter web run db:migrate` (`staging.yml`, `release.yml` line 121, `db-migrate.yml`) switches to the root command. The PR integration job and release verify job already call the root command. |
| `db:reset` | Data reset currently truncates **every** public table. It must skip `schema_migrations` (otherwise migrations re-run on existing tables) and the catalogue table `game`, which is slow to refill. `--drop` still drops everything, and the follow-up migrate plus an import restore it. Add a test for the skip list. |
| Catalogue import | `apps/api/scripts/import-games.mjs` (`pnpm games:import`) with a **provider interface**: each provider (`providers/igdb.mjs` first) turns its API into one normalised record shape, and the shared code handles filtering, eligibility, upserts (by `source` + `source_id`) and rate limiting (IGDB allows 4 requests/second; we stay at ≤3). Plus a manual `games-import.yml` workflow modelled on `db-migrate.yml` (choose staging or production; production keeps the approval gate). Resumable. |
| Secrets | `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET`: local `.env.local` (add to `.env.example`) and the `staging` and `production` GitHub environments. **Not** added to Vercel, because runtime never calls IGDB. |
| Runtime env | No new Vercel variables. `DATABASE_URL` (pooled) is already available to the API. |
| CI | Integration tests (below) run in the existing Postgres service job. Add `apps/api` migrations to its schema step. |
| Costs | Free. Data is tens of MB, well under Neon's free storage. Only the first request after idle wakes Neon compute. |

## Testing

- **Unit (API, Vitest):** clue ladder builder (fallbacks when developer equals publisher, missing franchise), summary redaction, guess state machine (win, lose at 10, duplicate guess, guess after finish, skip), streak calculation, UTC day boundary, image HMAC (tamper rejected, locked stage rejected), image processing output sizes.
- **HTTP e2e (fake repository):** the contract test that matters most: the JSON for an in-progress puzzle contains no answer, no locked clue and no unlocked-later image URL.
- **Integration (Postgres in CI):** migrations apply cleanly twice; two concurrent "today" requests create exactly one puzzle; concurrent guesses leave a consistent attempt; anonymous → user claim (including the conflict case); stats aggregates; search ranking and unaccented matching.
- **Web (node:test):** pure helpers such as the share-text formatter, countdown and registry. Stories build in `build-storybook`.
- Manual browser check at the end: layout, combobox, blur strength and crop on a few real games.

## Rollout order
1. Merge schema + migration runner + workflow changes. Staging migrates `dev` automatically.
2. Create the Twitch app, add the secrets, import the catalogue into `dev` and spot-check data quality (missing screenshots, odd titles, editions and DLC leaking in).
3. Merge the API, then the web UI. Play on staging (`www.dandoescode.online`) for a few days of puzzles.
4. Import into production through the workflow, then release as usual. Smoke test gains `GET /api/games/clue-master/today` (200 and no answer field).
5. Update `README.md`, `.github/project-context.md` (it still says no domain model exists beyond users and sessions), and the API and web docs in the same PRs as the code.

## Going commercial later

"Free API" and "free to show the images" are two separate questions, so a commercial launch means answering both. What I checked:

| Source | Commercial use | Notes |
|--------|----------------|-------|
| **IGDB** (Twitch) | Free tier is non-commercial only (their docs). Commercial use needs terms agreed with Twitch, which I could not confirm from the docs. | Best data: release dates, developers, publishers, genres, platforms, themes, franchises, covers, screenshots. |
| **RAWG** | Free plan is non-commercial only, 20,000 requests/month, backlinks required. The **Business plan is $149/month** for commercial use, 50,000 requests/month. | Covers most fields; the same image-rights caveat applies. |
| **Steam store/Web API** | Governed by the Steam Subscriber Agreement. Not verified for commercial use. | Steam games only, but strong screenshots and genres. |
| **Wikidata** | CC0 data, free for any use. | Structured facts only (developer, publisher, genre, platform, release date, series). No screenshots or covers. |
| **Giant Bomb, MobyGames** | Could not be checked (their pages blocked my request). | Treat as unknown until read directly. |

Practical points:
- **Images are the harder problem.** Covers and screenshots belong to their publishers. An API licence, even a commercial one, does not necessarily license displaying them in a commercial product. Before monetising, get legal advice on fair use, or use publisher press-kit/media terms, or use only screenshots from sources that allow it.
- A realistic commercial setup could be: **Wikidata for facts** (free to use) **plus a licensed or press-kit image source**, or a paid API (RAWG Business, or IGDB under agreed terms).

How the plan keeps that option open at almost no cost:
1. The schema is source-agnostic (`source` + `source_id`, full image URLs), so switching providers does not touch tables, API, or UI.
2. The importer has a provider interface, so adding `providers/rawg.mjs` or `providers/wikidata.mjs` is one new file.
3. Imports are re-runnable and upsert by `(source, source_id)`. A migration to a new provider is: import into `dev`, compare, re-run for production, and re-pick eligible answers.
4. Attribution text is a single component, so credits change in one place.
5. A short "Data and image sources" section in the README records the licence status, so the commercial question gets revisited before ads or paid features ship.

## Out of scope for v1 (and how the design leaves room)
- Archive of past puzzles: `puzzle` is already keyed by date and mode.
- More modes (screenshot zoom, cover pixel-reveal, higher or lower, etc.): `mode` column and `/games/<slug>` registry.
- Admin override of a day's answer: possible by inserting a `puzzle` row in advance; item 7b makes this a command.
- Accepting alternative editions or remasters as correct: v1 filters editions and DLC out of the answer pool, and a later `same_as` link can accept them.

## Work breakdown

Each item is meant to be one PR. "Needs" lists the items that must be merged (or at least done) first.

| # | Item | Needs | Scope |
|---|------|-------|-------|
| 1 | `spike-sharp-igdb`: spike `sharp` on Vercel and IGDB access | none | The user creates a Twitch app and stores `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in the root `.env.local`. Run a sample IGDB query to confirm field names (for example `game_type` versus `category`, `version_parent`) and how to rank by popularity. Deploy a tiny throwaway Nest route that uses `sharp` to a preview and confirm it works; if not, plan the image route in Next instead. Throwaway code, so no PR unless the findings change this plan (then update this file). |
| 2 | `db-migrations`: SQL migration runner and games schema | none | `apps/api/migrations` and `apps/api/scripts/migrate.mjs` (advisory lock, `schema_migrations`). Tables `game` (source-agnostic), `puzzle`, `attempt`, `guess`; extensions `pg_trgm` and `unaccent`. Root `pnpm db:migrate` runs the Better Auth migration first, then this one. |
| 3 | `db-tooling`: `db:reset` and workflow updates | 2 | Data reset must skip `schema_migrations` and `game`. Switch `staging.yml`, the release job in `release.yml` and `db-migrate.yml` to the root `pnpm db:migrate`. Add a test for the reset skip list. |
| 4 | `igdb-import`: provider-based catalogue import | 1, 2 | `apps/api/scripts/import-games.mjs` (`pnpm games:import`), a provider interface with `providers/igdb.mjs` first, a normalised record shape, edition and DLC filtering, the answer-eligibility flag (~1,500 games), resumable and rate limited. `games-import.yml` manual workflow, `.env.example` entries, and the two secrets in the `staging` and `production` GitHub environments (the user adds them). |
| 5 | `api-games-core`: games module in the API | 2 | `GamesModule`: database provider, repository, clue ladder, lazy puzzle creation, identity (session or anonymous cookie) with claim on sign-in, search, today, guess and skip, stats. Routes use `@OptionalAuth()` (and `@Public()` for search). See "Current status". |
| 6 | `api-images`: signed processed image endpoint | 5, 1 | HMAC token derived from `BETTER_AUTH_SECRET`, `sharp` cover pixelate and blur, seeded screenshot crop, full screenshot, host allowlist, immutable caching. |
| 7 | `web-games-ui`: games hub and Clue Master UI | 5, 6 | Delivered as the series of pull requests 7.1 to 7.10 (several split in two) listed in "Current status", not as one PR. |
| 8 | `tests-games`: games tests | 6 | Unit tests, the no-leak e2e contract test, Postgres integration tests (concurrency, claim, stats, search), web helper tests; extend the CI integration job. Write tests alongside items 5 to 7 where practical; this item covers what is left. |
| 9 | `docs-rollout`: docs, smoke test and rollout | 3, 4, 7, 8 | README (including the "Data and image sources" section recording licence status), project-context, API and web docs, an attribution component, smoke check; import into `dev`, verify on staging, import into production, release. |

Items 2, 4, 5 and 7 can overlap once their dependencies are merged; 1 should happen first because it can change items 4 and 6.

### Scheduling puzzles ahead (item 7b, nice to have)

Added on 2026-12-08 at the owner's suggestion: puzzles should be created by a scheduled job rather than by the first player of the day, and, since scheduled runs are limited, one run can create several days ahead so the job only needs to run weekly.

**Recommendation: do it as a nice to have after item 7 and before launch, not as a step between 5 and 6.** Reasons: it changes nothing a player can see until the UI exists; lazy creation is already race-safe (concurrent first requests create exactly one puzzle, tested), so it is not a correctness problem; and its main benefits (the owner can see or replace tomorrow's answer before it is live, and no player waits for the first-of-the-day insert, which costs a few milliseconds) are small until there are real players. Do it before launch because the preview and override are worth having on day one.

What to build:
- **Keep lazy creation as the fallback, always.** A failed or delayed job must never leave a day without a puzzle.
- **One place for the pick.** Move the "pick a random eligible game not used in the last 365 days" insert into a Postgres function (migration `0002`, for example `create_puzzle(mode, date)`), and call it from both `GamesRepository.getOrCreatePuzzle` and the scheduler, so the rules cannot drift between a TypeScript copy and a script copy.
- **A script and workflow.** `pnpm games:schedule` (in `apps/api/scripts`, `.mjs` like the importer) with `--days 14` (create the missing puzzles from today through the next 14 days), `--list` (show upcoming puzzles with their answers, for the owner only), and `--date YYYY-MM-DD --game <slug or id>` (override a day, refusing if the puzzle already has attempts). A `games-schedule.yml` workflow runs it on a **weekly** `schedule:` and on `workflow_dispatch`.
- **Weekly, creating two weeks ahead (the owner's suggestion).** Each run leaves at least a week of puzzles beyond the next run, so a late, skipped or failed run is harmless: the buffer covers it, and lazy creation covers anything beyond. It also makes the schedule's limits irrelevant (see below). Run it once at launch so the first two weeks exist immediately. A run that finds everything already created does nothing.
- **Why GitHub Actions rather than Vercel Cron.** Vercel Hobby cron allows at most one run a day with an unpredictable start (documented precision is ±59 minutes). A weekly job fits within that, so Vercel Cron would now work, but it calls a route on the deployment, which here would be a public API route needing a new `CRON_SECRET` variable. A GitHub schedule needs no new public surface and reuses the `DATABASE_URL_UNPOOLED` secret; its start can also be delayed, which does not matter at this cadence.
- **Approval.** The `production` GitHub environment requires the owner's approval, so the scheduled run waits for one click a week, which is acceptable and keeps the production gate intact (recommended). If that becomes annoying, use a second environment such as `production-schedule` (main-only, no reviewer, only `DATABASE_URL_UNPOOLED`); it gives that workflow the same database credential, but only the committed script from `main` can run. `staging` has no reviewer, so it can schedule without a click.
- **Tests:** the function (idempotent, no repeat within 365 days, concurrent calls create one puzzle), the script's `--days`, `--list` and override rules, and that an override cannot replace a puzzle with attempts.
- **Docs:** README (workflow and commands), API docs, and update "Admin override" in "Out of scope".

## Spike findings (work breakdown item 1, done 2026-12-03)

**`sharp` on Vercel.** `sharp` 0.35.5 added as an API dependency installs and runs in the deployed Nest service on a Vercel preview (Linux): it created an image, fetched a cover from `images.igdb.com` (egress works), and pixelated and blurred it. The image endpoint therefore stays in the API, and the Next.js fallback is not needed. The lockfile already holds the `@img/sharp-linux-x64` binary. Pin the version the same way as other dependencies.

**IGDB access.** The Twitch credentials work. The token request returns a token valid for about 61 days, and the API answers with `Client-ID` and `Authorization: Bearer` headers (queries are POST bodies in Apicalypse syntax). Findings that change the importer:
- **Filter by `game_type`, not `category`.** `game_types` are: 0 Main Game, 1 DLC, 2 Expansion, 3 Bundle, 4 Standalone Expansion, 5 Mod, 6 Episode, 7 Season, 8 Remake, 9 Remaster, 10 Expanded Game, 11 Port, 12 Fork, 13 Pack/Addon, 14 Update. Autocomplete allows types 0, 8, 9 and 10, all with `version_parent = null` (it excludes editions such as "Game of the Year"). **Answers use only types 0 and 8** (decided while building the importer): remasters such as "Skyrim - Special Edition" look identical to the original, so a player guessing the original would be marked wrong. A later `same_as` link could accept either.
- **Popularity is `total_rating_count`** (the Grand Theft Auto V record has about 6,100, The Witcher 3 about 5,600). Pool size with all required fields present (cover, screenshots, release date, summary, companies, genres, platforms) and types 0, 8, 9: ratings >= 200 gives 951 games, >= 100 gives 1,796, >= 50 gives 3,118, >= 20 gives 6,362. So "top ~1,500" is roughly **ratings >= 120**; make the cut-off a constant and rank within the eligible set rather than hard-coding a count.
- **Companies:** `involved_companies` carries `developer` and `publisher` flags per company, and one game can list many publishers (regional ones). Use all developers, but cap the publisher clue at the first two or three and put the main publisher first. A company can be neither (porting or support studios), so ignore those.
- **Franchise clue:** both `franchises` and `collections` exist; use `franchises`, fall back to `collections`.
- **Platforms** can be long (seven for The Witcher 3, including the newest consoles); the clue should show them in a stable order and cap the length.
- **Summaries** often contain the full title, so redaction must also catch partial titles, subtitles and abbreviations.
- **Images:** `https://images.igdb.com/igdb/image/upload/t_<size>/<image_id>.jpg`, with `t_cover_big` (264 px wide) for covers and `t_1080p` for screenshots. Store full URLs, as the schema already says. The host allowlist is `images.igdb.com`. Many games have 5 to 18 screenshots; requiring at least 3 is easy to meet.
- **Rate limit:** 4 requests per second (stay at 3 or fewer). Page through results with `limit` and `offset`; check the docs for the maximum page size when writing the importer.

Credentials: `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` are in the root `.env.local`. They still need adding to the `staging` and `production` GitHub environments in item 4.

## Risks
- **Licensing:** IGDB's free tier is non-commercial. Ads or paid features need a different source or agreement, and publishers' cover and screenshot rights need separate thought (see "Going commercial later").
- **Data quality:** IGDB data is crowd-sourced; the import filters and a manual review of the answer pool are essential.
- **Serverless image processing:** see the `sharp` check above.
- **Cheating through the network tab:** covered by the "no locked data in responses" test.

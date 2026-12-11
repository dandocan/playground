# Playground

A personal project monorepo using pnpm workspaces, Next.js (App Router), and NestJS.

## Requirements

- Node.js 22.22.3+ on the 22.x LTS line (use `nvm use` with the included `.nvmrc`);
  see `engines.node` in `package.json` for other supported releases
- pnpm 10.34.7 (pinned in `package.json`; install with `npm install --global pnpm@10.34.7`)

## Quick start

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:3001 (returns `Hello World!`)
- Proxied backend: http://localhost:3000/api
- Daily games: http://localhost:3000/games (they need the game catalogue; see "Importing the game catalogue")

The Next.js runtime proxy forwards `/api` and `/api/*` to NestJS, stripping the `/api` prefix.
Frontend requests can use relative URLs such as `fetch('/api')`, without CORS configuration.
Keep other frontend API routes outside this prefix to avoid shadowing the backend proxy.

## Structure

```text
apps/
  web/   Next.js frontend (TypeScript, ESLint)
  api/   NestJS backend (TypeScript, Oxlint, Vitest)
```

## Commands

Run these from the repository root:

| Command | Description |
| --- | --- |
| `pnpm dev` | Start both apps in watch mode |
| `pnpm build` | Build both apps |
| `pnpm start` | Start both production servers after building |
| `pnpm lint` | Lint both apps |
| `pnpm test` | Run backend unit tests, then frontend tests (Node runner for the proxy and configuration, Vitest for logic and components) |
| `pnpm test:e2e` | Run backend HTTP integration tests |
| `pnpm test:integration` | Run the web/API session test; needs `TEST_DATABASE_URL` (see the API docs), skipped otherwise |
| `pnpm env:sync` | Create or update the root `.env.local` with Vercel Development and Preview variables |
| `pnpm db:migrate` | Apply the Better Auth schema, then the API's SQL migrations (`apps/api/migrations`), to the database in `DATABASE_URL_UNPOOLED` |
| `pnpm db:reset` | Delete all rows in the dev database except the migration ledger and the game catalogue (`--drop` also drops every table and re-runs both migrations, `--dry-run` only shows the target) |
| `pnpm games:schedule` | Create the next two weeks of daily puzzles ahead of time (`--list` shows the answers, `--date D --game G` sets a day's answer; see "Scheduling puzzles" in the [API guide](apps/api/docs/README.md)) |
| `pnpm games:import` | Fill or refresh the game catalogue from IGDB (`--dry-run` only reports; see "Importing the game catalogue") |

To target one workspace, use commands such as `pnpm --filter web dev`
or `pnpm --filter api start:dev`. Install dependencies from the root;
`pnpm-workspace.yaml` defines the workspaces and the repository uses a single
`pnpm-lock.yaml`. Use `pnpm install` when changing dependencies and
`pnpm install --frozen-lockfile` in CI to enforce the committed lockfile.

## Configuration

The defaults require no environment files. To use a different backend address,
set `API_PORT` for NestJS and `API_URL` for Next.js:

```sh
API_PORT=4001 API_URL=http://localhost:4001 pnpm dev
```

`API_URL` is server-only, must include the protocol, and is read per request,
not during builds. Outside Vercel it defaults to `http://localhost:3001`.
Next.js uses `PORT` (default 3000); NestJS uses `PORT`, then `API_PORT`, then
3001. For ordinary workspace development, leave `PORT` unset so the two apps
use different defaults.

### Local environment variables

Pages and routes that need no sign-in work without any environment file. Sign-in,
the database scripts and the protected API routes need the variables listed in
[`.env.example`](.env.example). Copy it to `.env.local` in the repository root
(or run `pnpm env:sync`) and fill it in. That one file is shared:

| Reader | How it loads the root `.env.local` |
| --- | --- |
| Web app (Next.js) | `next.config.ts` loads it as a fallback after `apps/web/.env.local` |
| `pnpm db:migrate` and `pnpm db:reset` | Node `--env-file`, root file first and `apps/web/.env.local` second |
| API (`pnpm --filter api start:dev`) | Nest's `--env-file`; skipped with a notice when the file does not exist |

Precedence, highest first: variables already set in the environment (shell, CI),
then `apps/web/.env.local` for the web app, then the root `.env.local`. The
`apps/web/.env.local` file is optional and only needed to override a value for
the web app. Restart the dev servers after editing either file. The API needs
`DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` for routes that
require a session, and they must match the values the web app uses.

### Syncing variables from Vercel

To develop against the Vercel project's variables, run from the repository root:

```sh
pnpm env:sync
```

This requires the Vercel CLI, authenticated (`vercel login`), and the repository
linked to the project (`.vercel/project.json`). The script pulls the Preview and
Development environments and writes them to the root `.env.local`:

- Development values win when both environments define the same key.
- Existing keys in `.env.local` are updated in place; new keys are appended,
  and any local-only keys are left untouched.
- Production is never pulled.
- Vercel does not export Preview secrets. They are skipped with a warning, so
  set those locally if needed.
- Vercel system and build variables (`VERCEL`, `VERCEL_*` including the rotating
  `VERCEL_OIDC_TOKEN`, `TURBO_*`, `NX_*`) are never written, and any already in
  `.env.local` are removed. They describe a Vercel build, and `VERCEL=1` makes the
  local `/api` proxy fail with "API service is not configured".

`.env*` files are gitignored, so the synced file stays local. Keys removed from
Vercel are not removed from `.env.local`; delete them by hand.

### Migrating and resetting the database

Authentication data lives in Neon Postgres: the `production` branch for the
deployed site, and the `dev` branch for local development and Preview.

**Dev and Preview (from VS Code).** Run **Tasks: Run Task** and pick one of the
`DB:` tasks, or run the same commands in a terminal:

| Task | Command | Effect |
| --- | --- | --- |
| DB: migrate dev | `pnpm db:migrate` | Creates any missing Better Auth tables and columns, then applies pending API migrations. Safe to repeat, never drops anything |
| DB: show reset target (dry run) | `pnpm db:reset --dry-run` | Shows the database and row counts, changes nothing |
| DB: reset dev data | `pnpm db:reset` | Deletes all rows in every `public` table except `schema_migrations` and the `game` catalogue, and keeps the schema |
| DB: reset dev schema | `pnpm db:reset --drop` | Drops every `public` table, then re-runs `pnpm db:migrate` (the catalogue must be imported again) |

Both resets show the target and row counts, then ask you to type the branch name.
They read `DATABASE_URL_UNPOOLED` and `NEON_BRANCH` from the local env files (see
"Local environment variables"), and
refuse to run if `NEON_BRANCH` is missing or names `production`, `prod` or `main`,
so a local machine cannot reset production.

**Production (from GitHub).** Both workflows are run manually from the Actions tab
on `main`, and share one concurrency group so they never overlap. They run in the
`production` GitHub environment, which must hold the `DATABASE_URL_UNPOOLED`
secret (the Neon `production` branch's non-pooled connection string) and can
require a reviewer's approval.

- **Database migrate (production):** applies the same migrations as `pnpm db:migrate`.
  Run it before deploying a change that needs new tables or columns, because the
  app fails with a "Database schema mismatch" error until the schema exists.
- **Database reset (production):** choose `data` (delete all rows except the migration ledger and game catalogue) or `schema` (drop
  all tables and re-run the migration) and type `reset production` to confirm.
  Resets are destructive and cannot be undone, so Neon's point-in-time restore is
  the only way back.

### Importing the game catalogue

The daily games read their games from the `game` table, which `pnpm games:import` fills
from [IGDB](https://www.igdb.com). The running app never calls IGDB; only this script and
workflow do.

- **Locally:** set `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` (a free application at
  [dev.twitch.tv/console](https://dev.twitch.tv/console), client type Confidential) in the root
  `.env.local` and run `pnpm db:migrate` first. `pnpm games:import --dry-run` fetches and reports
  without touching the database; `--limit 600` does a short trial run. It targets
  `DATABASE_URL_UNPOOLED`, so it fills your dev database.
- **Options:** `--min-ratings` (default 10) is how popular a game must be to appear in the guess box,
  about 10,800 games; `--answer-min-ratings` (default 120) is how popular it must be to be a daily
  answer, about 1,460 games that also have every field the clues need. A full run takes under a minute
  and the catalogue is about 25 MB.
- **Safe to repeat:** games are matched on `(source, source_id)` and refreshed in place. Nothing is
  deleted, so a game that later falls below the cut-off keeps its last values.
- **From GitHub:** the **Games import** workflow (run from `main`) takes a `staging` or `production`
  target and runs in the matching GitHub environment, which needs the `DATABASE_URL_UNPOOLED`,
  `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` secrets. Production keeps its reviewer approval.
  Run the import after the schema exists there (staging migrates on every push to `main`, production on
  every release).
- **Data terms:** IGDB's free tier is for non-commercial use. See "Going commercial later" in
  [the Clue Master plan](docs/plans/clue-master/plan.md) before adding ads or paid features.

### Scheduling the daily puzzles

A puzzle is made for each UTC day by the database's `create_puzzle()` function, either ahead of time or,
if none exists yet, by the API when the first player asks. `pnpm games:schedule` (see "Scheduling puzzles"
in the [API guide](apps/api/docs/README.md)) makes them ahead of time so you can look at, or change, an
answer before it goes live.

- **Weekly, automatically:** the **Games schedule** workflow runs every Monday at 03:17 UTC for `staging`
  and `production` and creates today and the next 14 days (it never prints the answers). Each run leaves
  at least a week of puzzles beyond the next one, so a late, skipped or failed run is harmless, and the
  API still makes any missing puzzle. The production run waits for the reviewer's approval of the
  `production` environment, like the other production workflows: **expect one approval request a week**.
  It needs the `DATABASE_URL_UNPOOLED` secret in both environments, as the import does.
- **By hand:** run the workflow from `main` and choose the target and number of days, or run
  `pnpm games:schedule` locally (it fills your dev database).
- **Looking at or changing an answer:** `pnpm games:schedule --list` and `--date D --game G` run locally
  against `DATABASE_URL_UNPOOLED`; to do it for staging or production, put that environment's URL in the
  shell for the command. Change an answer before anyone has started that puzzle.
- **Things to know:** run it after the schema is current (staging migrates on every push to `main`,
  production on every release); GitHub turns scheduled workflows off after 60 days without any repository
  activity, so re-enable it from the Actions tab if that ever happens. Run it once at launch so the first
  two weeks exist straight away.

### Releasing to production

`main` and production are separate deployments:

| Environment | Deployed by | Database |
| --- | --- | --- |
| Staging (`main`) | Vercel, on every push to `main`, as a Preview deployment served at `https://www.dandoescode.online` (also at the stable branch URL `playground-git-main-<team>.vercel.app`) | Neon `dev`, migrated automatically by the **Staging migrate (main)** workflow |
| Production (`www.dandoescode.dk`) | Only the **Release (production)** workflow, through the `production` branch | Neon `production`, migrated by the release |

Vercel's Production Branch is `production`, so merging to `main` never changes the live site.
To release, run **Release (production)** from the Actions tab on `main`:

1. **Verify:** lists the commits that would ship, then runs lint, unit tests, e2e tests, the auth integration test and the build on the exact commit. It stops if `production` has commits that are not on `main`.
2. **Approval:** the `production` GitHub environment asks for a reviewer, after verification so you approve a known-good commit.
3. **Migrate:** applies the database migration to production first. It only adds what is missing, so the code that is live keeps working until the deploy.
4. **Deploy:** fast-forwards `production` to the commit, which makes Vercel build it with the Production variables, and waits for that deployment to succeed.
5. **Smoke test:** checks `/api`, `/api/auth/ok`, `/api/me` (401), `/sign-in` and `/account` on the live domain.

If the smoke test fails, use **Instant Rollback** on the previous deployment in the Vercel dashboard, then fix forward on `main`. Do not push to `production` by hand.
Keep schema changes additive across a release (add first, remove in a later release), because the old code runs briefly against the new schema.
Staging is a Preview deployment, so it shares the preview limits below. Social sign-in works there because the Google client lists `https://www.dandoescode.online/api/auth/callback/google`, and a separate GitHub OAuth app (callback `https://www.dandoescode.online/api/auth/callback/github`) supplies `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` through Preview variables scoped to the `main` branch, which override the all-Preview values. Rotate those two in Vercel (Preview, branch `main`) and redeploy staging.

One-time setup for this flow:

- Create the `production` branch at the commit that is live now (`git push origin <sha>:refs/heads/production`) and set it as **Production Branch** in Vercel under Settings, Git.
- GitHub environments: `production` (reviewer, `DATABASE_URL_UNPOOLED` for the Neon `production` branch) and `staging` (`DATABASE_URL_UNPOOLED` for the Neon `dev` branch, no reviewer).
- The staging domain: `www.dandoescode.online` is assigned to the Preview environment on branch `main`, and `dandoescode.online` redirects to it. At the DNS host, `www` is a CNAME and the apex an A record, both to the values shown under Settings, Domains in Vercel. The project's protection setting only exempts production custom domains, so staging redirects to the Vercel login (checked: it answers `302` to `vercel.com/sso-api`) and only Vercel team members can open it. Scripts need a protection bypass to call it.

## Vercel deployment

Import the repository as **one Vercel project**, with its Root Directory set
to the repository root. [`vercel.json`](vercel.json) defines two independently
built services:

| Service | Framework | Public access |
| --- | --- | --- |
| `web` | Next.js | All paths through the top-level catch-all rewrite |
| `api` | NestJS | Internal only; no direct public rewrite |

The `web` service declares a binding to `api`. Vercel injects `API_URL` at
function runtime: **do not set it manually in Vercel**. The web app's Node.js
route handler forwards `/api` and `/api/*` over this binding, preserving the
existing public API URLs while stripping `/api` before NestJS receives them.
The web proxy exposes every API route publicly, so the API protects itself: a
global guard requires a valid Better Auth session cookie on every route that is
not marked `@Public()` (see the [API guide](apps/api/docs/README.md)). The API
reads the same `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` as
`web`, which Vercel shares because both services are in one project.

No binding is read during builds or from middleware. NestJS honors the `PORT`
provided by Vercel. No separate API project, public backend URL, or CORS setup
is needed.

With the Vercel CLI installed and authenticated, run from the repository root:

```sh
vercel dev
```

This runs both services together and injects the binding. Check `/` for the
frontend and `/api` for `Hello World!` on the local URL printed by the CLI.
Use `vercel deploy` or the connected Git integration to deploy the same project.

### Environments and previews

| Vercel environment | Database (Neon branch) | `BETTER_AUTH_URL` |
| --- | --- | --- |
| Production (`www.dandoescode.dk`) | `production` | `https://www.dandoescode.dk` |
| Preview (every pull request) | `dev` | **Must not be set**; each deployment's own `https://$VERCEL_URL` is used |
| Preview, branch `main` only (staging) | `dev` | `https://www.dandoescode.online`, a branch-scoped variable that overrides the rule above for `main` |
| Development (`vercel dev`, `pnpm env:sync`) | `dev` | `http://localhost:3000` |

Previews share the `dev` database with local development. Never set
`BETTER_AUTH_URL` for the Preview environment as a whole: with it set to `localhost`, a preview
builds sign-in links, password-reset links and OAuth redirects that point at
localhost, and issues a cookie without the `Secure` flag. The only exception is the
variable scoped to the `main` branch, which gives staging its own stable address.
Production deploys fail without it, by design, but previews fall back to the deployment URL.

On a preview, email and password sign-up, sign-in, password reset and the protected
API routes work. **Social sign-in does not**: Google and GitHub only accept the
callback URLs registered for the OAuth app, and every preview has a different
hostname. Test social sign-in locally or on production. Previews sit behind Vercel
Deployment Protection, so open them while signed in to Vercel. To call one from a
script, use `vercel curl <path> --deployment <url>`, but note that it creates a
persistent Deployment Protection bypass secret on the project; revoke it under
Settings, Deployment Protection, Protection Bypass for Automation when you are done.
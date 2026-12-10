# Repository Guidance

- This repository is a pnpm workspace with a Next.js app in `apps/web` and a NestJS app in `apps/api`. Keep changes within the owning app unless a shared workspace concern requires a root-level change.
- For cross-app or architectural work, read [project-context.md](project-context.md) first. Update it when app boundaries, request flow, runtime configuration, or test conventions change.
- Inspect the relevant implementation and nearby tests before changing behavior. Follow the existing framework, naming, formatting, and error-handling conventions.
- Prefer the smallest complete change that fits one reviewable pull request. Avoid speculative abstractions, unrelated cleanup, and new dependencies when existing platform or project utilities are sufficient.
- Keep pull requests small; see "Pull request size" below.
- Add or update tests for behavior changes. Use Vitest for the API; in the web app use Vitest with Testing Library for logic and components (co-located `*.test.ts(x)`) and Node's test runner for scripts, the proxy and configuration (`apps/web/test`). Keep tests focused on observable behavior.
- Run the narrowest relevant check after editing, then broader checks when the change crosses app boundaries. Root commands include `pnpm lint`, `pnpm test`, and `pnpm build`.
- In the web app, make client-side HTTP requests with TanStack Query (`@tanstack/react-query`), not ad hoc `fetch` in components or effects: a plain fetcher in `src/lib/<feature>/api.ts`, keys and `queryOptions` in `queries.ts`, and hooks that use them. The app's query client and provider are `src/lib/query-client.ts` and `src/components/query-provider.tsx`. Server-side code and the Better Auth client are not affected.
- Use pnpm for dependency and workspace commands. When dependencies change, update the root lockfile and verify with `pnpm install --frozen-lockfile` when appropriate.
- Preserve unrelated user changes. Do not commit unless explicitly asked.

## Pull request size

The owner reviews every pull request, so keep each one small enough to review in one sitting.

- **Target: about 400 hand-written lines changed and at most 10 files.** Do not count `pnpm-lock.yaml`, generated files (such as shadcn components added with the CLI) or snapshots. Tests and documentation do count, because reviewers read them.
- **One concern per PR.** A feature, a refactor, a dependency or tooling change, and generated code are separate PRs. Do not mix them.
- **Every PR stands alone.** It is green in CI, includes its own tests and documentation, can be merged without the next PR, and leaves `main` deployable.
- **Unfinished features stay unreachable.** Build from the bottom up (tooling, pure logic, components, wiring) and add the links, navigation and routes that expose a feature in the last PR of the series.
- **Plan the series before writing code** for anything likely to exceed the target: use the `split-into-pull-requests` skill, record the slices in the feature's plan document, and agree them with the owner. Then implement one slice at a time.
- **Sequential by default.** Start the next slice from `main` after the previous PR is merged. Do not stack branches unless the owner asks.
- **Measure before opening** (`git diff --stat main...`). If a slice has outgrown the target, stop and split it instead of pushing on. Open an oversized PR only when the owner has explicitly accepted it, and say so in the description.
- State the position in the series in the description ("Part 3 of 8"), what is deliberately not included, and what comes next.

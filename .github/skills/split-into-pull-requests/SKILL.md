---
name: split-into-pull-requests
description: "Break a feature or large change into a series of small, independently mergeable pull requests. Use before implementing anything likely to exceed about 400 lines or 10 files, when a branch has grown too large, or when asked to plan, slice or split work into PRs."
---

# Split Into Pull Requests

Turn one large piece of work into a short series of pull requests that each take one sitting to review. The size target and rules are in the "Pull request size" section of `.github/copilot-instructions.md`.

## Procedure

1. **Estimate the whole change.** List the areas it touches (dependencies, generated code, shared logic, components, routes, API, database, docs) and roughly how many hand-written lines and files each needs. If it fits in one PR (about 400 lines, 10 files), stop: no series is needed.
2. **Slice from the bottom up.** Typical order:
   1. tooling and dependency changes (alone, so a failure is easy to attribute);
   2. generated code (for example shadcn components);
   3. database or API contracts;
   4. pure logic and helpers with their tests;
   5. presentational components with stories and component tests;
   6. wiring that makes the feature work;
   7. entry points last (links, navigation, home page), which is what exposes the feature to users;
   8. documentation wrap-up, if it was not already included with each slice.
3. **Check each slice** against these rules; split or merge slices until all pass:
   - one concern, nameable in a single phrase;
   - within the size target;
   - merges on its own, passes CI, and leaves `main` deployable;
   - carries its own tests and documentation;
   - unreachable by users until the final slice, unless it is meant to be visible;
   - no slice makes sense only together with a later one.
4. **Order for risk and for dependencies.** Put uncertain or risky slices early (new tooling, security-sensitive code such as redirect validation, anything touching the database). Note which slices are independent so they may be reordered.
5. **Write the series into the feature's plan document** (for example `docs/plans/<feature>/plan.md`) as a status table: number, title following `type(app): summary`, scope, tests and docs, estimated size, reachable by users (yes or no), and state. Keep it current in every PR of the series, so another session can continue from it.
6. **Agree the series with the owner** before coding. Ask about anything that changes the shape: stacked or sequential PRs, the size target, what the first usable version includes.
7. **Implement one slice at a time**, sequentially by default: a branch from `main`, one concern, then `open-pull-request`. Start the next slice only after the previous one is merged, unless the owner has asked for stacked PRs.
8. **Re-measure as you go.** If a slice grows past the target, stop and split it rather than finishing it, and update the plan table.

## Output template

```
Series: <feature> (<N> PRs)

| # | Title | Scope | Tests and docs | Size | Reachable |
|---|-------|-------|----------------|------|-----------|
| 1 | chore(web): ... | ... | ... | ~150 | no |

Order and dependencies: <which must come first, which can swap>
Risks: <what could force a re-split>
Decisions needed: <questions for the owner>
```

## Do not

- Split by file type alone (all tests in one PR, all docs in another). Tests and docs belong with the code they cover.
- Create slices that leave `main` broken, or that ship a link to a page that does not work yet.
- Mix a refactor, a dependency upgrade or generated code into a feature slice.
- Keep going on an oversized branch because it is nearly done.

---
name: implement-feature
description: "Implement a scoped feature in this repository, following local architecture and validating the result."
disable-model-invocation: true
argument-hint: "Describe the desired behavior and constraints"
---
Implement the requested feature in this repository.

- Inspect the relevant app, nearby tests, and repository guidance before editing.
- Size the work first. If it will likely exceed the pull request size target in `.github/copilot-instructions.md` (about 400 hand-written lines, 10 files), use the `split-into-pull-requests` skill and implement only the next slice, not the whole feature.
- Identify the expected behavior and the smallest appropriate implementation.
- Follow established patterns and preserve unrelated user changes.
- Add or update focused tests for the changed behavior.
- Run the narrowest relevant validation and report the result, including anything that could not be verified.
- Stop at the end of the slice and say what comes next. Do not commit changes.

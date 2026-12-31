---
name: Pre-Push Local Test Gate
description: "Open before pushing a PR commit in a pod when the repository ships scripts/select-tests.mjs: run the PR-scoped test selector against the base branch and execute the selected local unit tests and build/typecheck checks first."
parents:
  - Code Change
---
When a repository ships `scripts/select-tests.mjs`, run its PR-scoped
selector locally in the pod before pushing so regressions are caught in
seconds instead of triggering full CI runs and follow-up agent wakes.

## 1. Select affected tests

- Stage or commit any new/untracked files first so `git diff` includes
  them.
- Run the selector against the target base branch (usually `origin/main`):

  ```bash
  node scripts/select-tests.mjs --base origin/main
  ```

- The selector prints JSON:
  `{ mode, reason, unitTests, graphTests, runAieoBuild, runJamieTypecheck }`
  where `mode` is `"none"`, `"targeted"`, or `"full"`.

## 2. Run selected local checks

- **`mode: "none"`:** no tests or builds are affected — proceed to push.
- **Unit tests:**
  - `mode: "targeted"` with non-empty `unitTests`: run
    `npm test -- <unitTests...>` (or set `STRUT_TEST_FILES` to the JSON
    array and run `npm test`).
  - `mode: "full"`: run `npm test`.
  - If running app tests while a `strut` server is running in the pod,
    set `TMPDIR` to a fresh directory so the build cache does not collide.
- **Typecheck & build flags:**
  - Run `npx tsc --noEmit` when TypeScript source files changed.
  - If `runAieoBuild` is `true`, run `npm run build:aieo`.
  - If `runJamieTypecheck` is `true`, run `npx tsc -p tsconfig.jamie.json`.
- `graphTests` require Neo4j and run in CI unless Neo4j is running in the
  pod.

## 3. Fix before pushing

- If any selected test, build, or typecheck fails, fix the issue in the
  same turn and re-run the selector and failing checks until they pass.
- Only run `git push` and open or update the pull request once the local
  gate passes.

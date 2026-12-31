---
name: PR Stacking and Conflict Detection
description: "Open before branching or opening a PR when other PRs or sibling jobs are active in the same repository: detect overlapping file or subsystem touchpoints, run disjoint work in parallel, and sequence or stack overlapping PRs."
parents:
  - Code Change
---
Detect overlapping scope before branching or opening a pull request so
merging one PR does not trigger cascading conflict repairs and full CI
reruns across sibling PRs.

## 1. Map touchpoints before branching

- Identify the target repository and expected file, directory, or
  subsystem touchpoints for this change.
- Check open pull requests in the same repository and any active sibling
  jobs (for example, features in the same Canvas milestone or plan).

## 2. Choose parallel, sequenced, or stacked

- **Disjoint scope → run in parallel.** If no open PR or active sibling
  job touches the same files, shared modules, schemas, or subsystem,
  branch from the default branch and open the pull request against the
  default branch.
- **Overlapping scope → sequence or stack.** Do not open a competing PR
  against the default branch blindly:
  - **Sequence (default):** wait for the prerequisite PR to merge when
    ordered via `DEPENDS_ON` (or when parallel progress is not needed).
  - **Stack:** when building on an unmerged prerequisite PR or working in
    parallel on overlapping scope, branch from the prerequisite PR's head
    branch and open the pull request with that branch as `base`. Note the
    prerequisite PR in the description so they merge in order (e.g. via
    the merge queue).
- Only stack when scopes overlap or one change builds on another; keep
  unrelated changes independent against the default branch.

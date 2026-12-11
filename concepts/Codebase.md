---
name: Codebase
description: The code this box works on, as pages. Under it, a page for each workspace that has been baked and for each repository whose Document switch is on, and later a page for each feature.
---
The code this box works on, as pages: the way in for a person and for a
model. This page stays as it is. The pages under it change.

- **A page for each workspace that has been baked,** `<workspace>
  workspace` (`hive workspace`). The `stadeum/pods` package writes it at
  the bake: a diagram of the workspace's systems, each arrow a real
  connection labelled with the setting that points it, then the system
  in words, then how to run it. Start there to see how a workspace's
  repositories fit together. A workspace never baked has none.
- **A page for each repository whose Document switch is on,**
  `owner/repo` (`stakwork/strut`), here and under each of its
  workspaces' pages. The `stadeum/code-graph` package writes it from the
  repository's README, AGENTS.md and manifests, and again when they, its
  workspaces or how it ships change: what it is for, how to build and
  run it, its layout, how it ships. A page someone edited is left as it
  is. Start there to see what one repository is.
- **Later, a page for each feature** under its repository's. The dream
  keeps them in step with what is merged.

The repositories themselves, and the workspaces they are grouped in, are
on the `Repositories` page and in the Code app.

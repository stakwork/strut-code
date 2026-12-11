---
name: Repositories
description: The box's workspaces, the repositories in them and the environments they run in, kept by the stadeum/code package in the graph, and how another package reads them.
---
The box's workspaces, and the repositories in them, are graph nodes kept
by the `stadeum/code` package. People make and change workspaces in its
app, **Code**, picking repositories from what their own accounts reach,
or by address. A job agent reads them with the `repositories` tool
(`stadeum_code_repositories`) and makes one, or adds to one, with the
`workspace` tool (`stadeum_code_workspace`).

A repository is the box's while it is in a workspace. One taken out of
the last workspace it was in leaves the box. While the box has no
workspace, the Code app suggests a default one from what the viewer's
forges reach: every repository picked on GitHub, or the five most
recently pushed when an org granted all of its repositories, named after
their owner. It is written only when someone presses Set up, as them.

Every 15 minutes `check` asks each repository's remote for the head of
its default branch (as `git ls-remote <url> HEAD` does) and records a
head that moved. Then `ingest` takes each new head in. Today `ingest`
only records the commit.

A repository is reached by its https address, public or private. A
private one is read as a person, with their own token for its host: the
person who puts it in a workspace, then the `check` workflow's owner,
whom its schedule runs as. When that person has connected no account for
the host, or theirs cannot read the repository, its `problem` says so
and names them.

## The contract

Another package reads these nodes without requiring `stadeum/code`. These
fields, the link and a workspace's page are what it may rely on. Only
`stadeum/code` writes the nodes and the link. Another package keeps its
own things on a `Workspace` as files on the node (strut's files on a
node): they go with it when it is deleted.

### `Repository`

Keyed by `url`.

| Field | Holds |
| --- | --- |
| `url` | The repository's address: `https://<host>/<owner…>/<name>`, lowercase host, with no credentials, query, trailing slash or `.git`. The same repository added twice is one node. |
| `name` | The last part of its address. |
| `branch` | The remote's default branch: where its `HEAD` points. |
| `head` | The commit at the head of that branch when it was last checked, as a full hex id. |
| `checked` | When its remote was last asked, ISO 8601 in UTC. |
| `ingested` | The commit `ingest` last took in. Absent until it ran once. A `head` that differs is waiting for `ingest`. |
| `problem` | Why its last check failed, in a sentence. Absent when it passed. |
| `ships` | How it ships to an environment: `image` (a build published to a registry, run at the environment's tag), `branch` (one of its branches) or `release` (its newest version tag, such as `v1.4.0`). Absent: not shipped. |
| `image` | Its image's address with no tag, when `ships` is `image`: `ghcr.io/acme/app`, or `acme/app` on Docker Hub. |
| `promote` | What its CI runs to promote it, when `ships` is `image` or `release`: on GitHub a workflow's file name with a `workflow_dispatch` trigger, `promote-image.yml`. It takes `commit` (a full sha) or `version`, and for an image `channel` (the environment's tag); any other input has a default. Absent: no Promote. A branch needs none. |

### `Workspace`

Keyed by `name`.

| Field | Holds |
| --- | --- |
| `name` | Lowercase letters, digits, `.`, `_` and `-`, at most 63, starting with a letter or a digit: what a pod is claimed for. |
| `note` | What the person who made it wrote in Set up's "Additional information", in their own words, such as "the UI is strut; peel is for reference": trimmed, at most 4,000 characters. It is on the node from its first write, so a workflow run on `on: created: Workspace` reads it there. Written only when the workspace is made, and absent when they wrote nothing. |
| `folder` | Where the workspace is set up on the computer this strut runs on, when that is a person's own: an absolute path, one line, at most 1,000 characters, no trailing slash, such as `/Users/ada/stacks/chat`. A folder that lasts, its repositories side by side in it. Written by `stadeum/code/workspace` (`folder`, `""` takes it off), in the first write when the workspace is made with one. Absent on a box, where a pod holds the workspace. |

A workspace has no main repository. What runs it is its own setup, kept
on the node by the package that runs workspaces, not any one
repository's. A node from 0.6 and before may still carry `main`: it
means nothing now, and `check` clears it.

A workspace renamed in the Code app stays the same node (its `ref_id`),
so what is kept on it stays. A reader that keeps a workspace's name
finds it by its `ref_id` after a rename.

### `Environment`

Keyed by `name`. A place the box's software runs, such as staging or
prod: one per name for the whole box, whichever workspaces use it.

| Field | Holds |
| --- | --- |
| `name` | A workspace's grammar: lowercase letters, digits, `.`, `_` and `-`, such as `prod`. Two names strut's graph keys alike (`pre-prod`, `preprod`) are refused as one. |
| `tag` | The image tag it runs, for a repository that ships as an image: `latest`, `stable`. |
| `branch` | The branch it runs, for a repository that ships as a branch: `main`, `stable`. |
| `prerelease` | True when it runs a repository's newest pre-release (`v1.5.0-rc.1`), for one that ships by releases. Absent: its newest release. |
| `order` | Its column, left to right, from 0: the one closest to the code first. |

What an environment runs of a repository is read live, never kept: the
`environments` tool (`stadeum_code_environments`) reads an image's tag from
its registry (its `org.opencontainers.image.revision` label is the commit),
and a branch or a release through strut's `git/remote-refs`, as the person
asking. An environment no workspace uses any more is deleted.

The tool also says what waits for each environment. Each cell is compared
with the cell on its left in its workspace, the first with the head of the
repository's default branch: `waiting` is what the left has that it lacks,
`only` what it has that the left lacks (a fix made straight on it). Each is
a `count` and the newest `changes`, each one a pull request's `title`, its
`number` when the commit's text gives one, its `commit` and `date`, read
with git alone through strut's `git/compare`. A workspace that uses prod
alone compares prod with the default branch, so each workspace has its
own `cells`. Given a `repository` and a `commit` of it, such as a pull
request's merge commit, each of its cells says whether it `has` it, and
`commit.has` whether its default branch does: on prod, waiting, or not
merged.

Promoting moves a repository in an environment to what the environment on
its left runs in its workspaces (`stadeum_code_promote`), refused where
they disagree: a branch moved with git, never
past commits only the environment has, or the `promote` workflow started,
given `version` when the left shows one, else `commit` (never an image's
first environment, whose tag moves on each publish). Only an admin
promotes: a job agent's call is a card an admin accepts.

### A workspace's chat

Whatever sets a workspace up for the person who made it shows its work
in a Jamie chat of theirs `about` the workspace's node: strut's
`conversation/start { message, job, about: <ref_id> }`. Right after Set
up, the Code app asks strut for that person's chat about the workspace
(`conversation/list { about }`) for a few seconds and opens Jamie there,
and each workspace's card links to the newest one. A setup started some
other way, or none, shows no chat, and the Code app says so.

### The links

`Workspace -[INCLUDES]-> Repository`, one edge for each repository in the
workspace. A workspace holds one repository at least, and a repository
is in one workspace at least: one taken out of its last leaves the box,
its node deleted. A repository can be in several workspaces. Deleting a
workspace deletes its page, and each of its repositories in no other.

To read a workspace's repositories: find the `Workspace` by `name`
(`graph/find`) and take its `INCLUDES` neighbours
(`graph/graph-neighbors`). No `Workspace` of that name means the box has
none: the package is not installed, or nobody made it.

`Workspace -[DEPLOYS_TO]-> Environment`, one edge for each environment the
workspace uses. Deleting a workspace deletes each environment no other
workspace uses.

### A workspace's page

A workspace that has been baked has a page: the Concept `<workspace>
workspace` (`hive workspace`), under `Codebase` and under `Pod`. The
`stadeum/pods` package writes it at the bake: a diagram of the
workspace's systems, each arrow a real connection labelled with the
setting that points it, then the system in words, then how to run it.
A workspace never baked has none, so a page is also how a reader tells a
baked workspace from one never set up.

It is a page, not a field on the `Workspace` node, which keeps only its
`name`, Set up's `note`, its `folder` and its `INCLUDES` links. A page carries claims, cases and tests,
and the history keeps each edit with the run that made it. A
repository's own page is `owner/repo` (`stakwork/strut`), under
`Codebase` and under each of its workspaces' pages: `stadeum/code-graph`
writes it when the repository's **Document it** switch is on.

To read it, open the Concept by that name (`graph_graph_get { node_type:
"Concept", name: "hive workspace" }`). The `repositories` tool gives a
workspace's `page` when it has one, and the Code app links to it in the
Knowledge app. Renaming a workspace renames its page.

# strut-code

Your team's workspaces on Stadeum: pick the repos you work on together,
and agents keep up with every new commit and set each workspace up for
jobs.

A workspace is a set of the box's repositories, what a pod is claimed for.
A repository is the box's while it is in a workspace. A private one is
read as a person, with their own token for its host: whoever puts it in a
workspace, and for the scheduled `check` the `check` workflow's owner.
Strut picks the token by the address's host and hands it to git for that
host alone; the package never sees it, and names no forge, host or
secret.

## What it ships

| Part | What |
| --- | --- |
| `graph/Repository.yaml`, `graph/Workspace.yaml`, `graph/Environment.yaml` | The three graph types, and the `Workspace -[INCLUDES]-> Repository` and `Workspace -[DEPLOYS_TO]-> Environment` links |
| `concepts/Repositories.md` | The `Repositories` page: the contract another package reads these nodes by (each field, the link, a workspace's page) |
| `concepts/Code Change.md` | The `Code Change` page, a kind of job under strut's `Job`: how a change to one of the box's repositories is made and how it ends (below) |
| `concepts/Recent Workspaces.md` | The `Recent Workspaces` page, under strut's `Recent Work`: every agent turn opens with the box's workspaces and their repositories, the ones the person chatted about lately first (below) |
| `concepts/Codebase.md` | The `Codebase` page, a root: short, and it stays as it is. Under it go a page for each workspace that has been baked and for each repository whose Document switch is on, and under a repository's page one for each feature once its Map its features switch is on (both stadeum/code-graph's) |
| `apps/code/` | **Code**, every person's app, about making workspaces: a card for each, with its repositories, each with its branch and when it was last checked. The card's ⋯ menu opens the viewer's chat about it, its page once it is baked, and its files, such as its setup, once a package keeps some on it (`src/files.ts`). **New workspace** takes a name and repositories ticked from what the viewer's accounts reach (strut's `git/repositories`) or added by address. It and the suggested default's **Set up** take optional **Additional information**, and right after either the app opens Jamie in the chat about the new workspace (`src/chat.ts`). The same menu adds repositories, renames and deletes; a repository is taken out with its ×, and pressing its name opens its settings: how it ships, the first section of one dialog that later features add theirs to (`src/repository.tsx`), and on a box with stadeum/code-graph its code index, switches each off until turned on: **Document it** (a model writes the repository's own Concept, `owner/repo`, from its README, AGENTS.md and manifests; shown once code-graph has it, from 0.7.0), **Index its code**, **Describe its code** (a model writes the descriptions; it says what the first pass costs) and **Map its features** (a model writes a Concept for each feature under the repository's and keeps them up as pull requests merge; it needs the index, turns Document it on with it, and says how many features, how far their changes are read, how many wait and what they cost; turning it on asks first how many days back its first list reads and whether it aims for fewer or more features than the repository's size gives, until that list is made; shown once code-graph has it, from 0.8.0), with where each stands (`src/code-index.ts`, over code-graph's `indexes` and `settings`). Opened with an address (`add`), it opens New workspace with it filled in (`src/input.ts`). A card has two tabs, **Repositories** (the list) and **Environments**, shown once it uses an environment or to a viewer who may add one. Environments is a table: its repositories down, its environments across, each cell what that environment reads (`:stable`, `@main`, a release's tag) and *Up to date* or how many pull requests wait for it; pressing the count lists them, with **Copy as notes**, and for an admin **Promote to prod** (the list then stays as what went). The card's top line says what waits ("9 waiting for prod · 2 for staging"), and on the Environments tab **Edit environments** shows the controls that change them (`src/environments.tsx`, `src/cells.ts`) |
| `workflows/check.yaml` | Every 15 minutes (`schedules:` in `strut.yaml`): `heads`, then `ingest` on each repository whose head is not ingested. It writes no workspace |
| `workflows/ingest.yaml` | Takes a repository in at its head. Today it only records the commit: a parser plugs in here, before `record` |
| `steps/repositories.ts` | The job agent's tool and the app's read: the workspaces and their repositories, each workspace's page, and what the forges reach as the caller |
| `steps/workspace.ts` | The job agent's tool and the app's New workspace and changes: make a workspace, or put repositories in one or take them out, as the caller |
| `steps/rename.ts`, `delete.ts` | The app's Rename and Delete |
| `steps/environments.ts` | What each environment runs, for each repository of a workspace, and what waits for it, read live: the job agent's tool and the app's table (below) |
| `steps/environment.ts`, `ships.ts` | Add an environment to a workspace, change it or take it out; say how a repository ships, and what promotes it: the app's and the job agent's, as the caller |
| `steps/promote.ts` | Promote a repository in an environment to what the environment on its left runs: an admin's press in the app, or the job agent's card that only an admin accepts |
| `steps/_environments.ts` | Reading a cell: an image's registry, a branch or the newest release; what waits for it, through strut's `git/compare`; changing environments; and promoting one |
| `steps/default-workspace.ts` | The suggested default workspace's **Set up**, a person's press in the Code app |
| `steps/recent.ts` | The `Recent Workspaces` page's read step, which strut runs as the person before each turn |
| `steps/heads.ts` | `check`'s pass: strut's `git/remote-head` on each remote, four at a time, as the run's person |
| `steps/record.ts` | `ingest`'s step: the head, recorded as ingested |
| `strut.yaml` `job:` | The job agent's tools: `repositories`, `workspace`, `environments`, `environment`, `ships` and `promote` (a card: `approve:`), and strut's own `git/push` and `git/pull-request` |
| `steps/_code.ts` | What the steps share |

How it holds together:

- **Anyone makes workspaces, as themselves.** Any person the Code app is
  shown to makes and changes workspaces there, and the job agent does
  with the `workspace` tool, as the job's person. Each repository put in
  is asked for at its remote as that person first, so only one their own
  token reads goes in, and a refusal changes nothing. Whatever sets the
  workspace up runs as them too. The owner's rule (2026-11-23: *"anyone
  can make a workspace"*).
- **Only the Code app, or no page.** Strut's app door names a page's app
  from the identity it signed for the page (`ctx.app.name`). Any app may
  list these steps among its grants, so a change from another app, or a
  builder's preview of this one, is refused and says where workspaces are
  changed. A run that is nobody's changes nothing.
- **The graph through strut's own steps.** The steps write and read through
  `graph/find`, `graph/create-node`, `graph/edit-node`, `graph/delete-node`,
  `graph/create-triplet`, `graph/delete-edge` and `graph/graph-edges`, run
  from the step's own context (`ctx.registry`), so strut's rules for the
  graph hold as for any other caller.
- **An address is checked before it is stored.** Only
  `https://<host>/<owner…>/<name>`, with no credentials, query or `#`, each
  part letters, digits, `.`, `_` and `-`. It is written one way (lowercase
  host, no trailing slash or `.git`), so the same repository added twice is
  one node.
- **A remote is asked through strut, as a person.** `workspace` and `check`
  ask for a repository's default branch and head with strut's
  `git/remote-head` (one `git ls-remote --symref <url> HEAD`, no clone),
  run from the step's own context as the graph steps are. Strut reads it
  with the run's token for the address's host (`github.com`'s
  `GITHUB_TOKEN`, or the secret a forge's package serves that host with,
  `provides.git`): the person's own, as each person connects their
  account. The token goes to git for that host alone, never to the
  package; a public repository needs none. The package runs no git of its
  own.
- **What the forges reach, through strut.** New workspace lists strut's
  `git/repositories` (stakwork/strut#851): strut asks each forge package's
  `repositories` step, named on its `provides.git` entry, as the viewer.
  So GitHub, GitLab and Forgejo packages each fill it, and this one names
  none. Without the step, or with no forge package, a repository is added
  by its address.
- **A refusal says what a person can do.** From strut's error: no access
  (the person has not connected an account for that host, or it cannot read
  the repository), no repository there, unreachable, or no commits yet.
  `check` keeps it on the repository's node (`problem`), naming the
  workflow's owner it ran as, so whoever opens the Code app sees whose
  account is missing; New workspace says it to the person.
- **A repository is the box's while it is in a workspace.** A workspace
  holds one at least: emptying it is deleting it. A repository taken out
  of the last workspace it was in leaves the box, its node deleted.
  Deleting a workspace deletes its page and each of its repositories in no
  other. A workspace has no main repository: what runs it is its own setup,
  which the package that runs workspaces keeps on its node.
- **The default workspace waits for Set up** (the owner's rule,
  2026-11-23). While the box has no workspace, `repositories` gives a
  `suggested` one from what the viewer's forges reach: every repository
  picked on GitHub (`picked`, which a forge sets on a repository granted
  one by one), or the five most recently pushed when an org granted all
  of them, named after their owner. The Code app shows it with a **Set
  up** button, and nothing is written until someone presses it
  (`default-workspace`). It is then worked out again from what their own
  forges reach and written as them, so its setup runs as them; a
  repository whose remote refuses them is left out. No setup job starts
  unasked, and `check` writes no workspace.
- **Set up lands in a Jamie chat** (the owner's rule, 2026-11-23,
  stadeum's `plans/software.md` row 26: *"THE JAMIE CHAT IS THE BEST UI
  FOR ALMOST EVERYTHING"*). Set up, the default's or New workspace's
  Create, has one optional field, **Additional information**, for what the
  person knows ("the UI is strut; peel is for reference"). It goes on the
  `Workspace` as `note`, in the node's first write, so whatever sets
  workspaces up reads it from its `on: created: Workspace` run. That
  package (`stadeum/pods`) starts a Jamie chat of the person's `about` the
  workspace, with strut's `conversation/start`. Right after Set up, Code
  asks strut's `conversation/list { about: <the workspace's ref_id> }`
  for a few seconds and opens Jamie there, as the page rather than in
  the host's side panel (`appLink("strut/jamie", { session }, { open:
  "page" })`): the person lands in their chat with the job already
  running, with no extra click. When no chat turns up (nothing on the box
  sets workspaces up, or its setup refused), the card says so. Each card's
  ⋯ menu opens the viewer's chat about its workspace, the newest, in Jamie
  the same way; its Page, the workspace's page in Knowledge, opens
  beside. Code names no package and starts nothing itself.
- **A workspace's files are shown, never written.** What packages keep
  on a `Workspace` node (strut's files on a node, stakwork/strut#851), such
  as the setup `stadeum/pods` keeps there (`.pod/`: its Dockerfile,
  compose file and scripts, a version at each bake), Code reads with
  strut's `node/files`: `list: true` for every package's folder on the
  node, then one folder at one version. A card's menu has **Files** when
  some folder's newest version has any; the dialog shows each folder by
  its package, each version with files (newest first) and each file's
  text, or its size when it isn't text. A folder whose newest version is
  empty keeps nothing now (pods writes one for a workspace made again) and
  isn't shown. Code names no package here, and its page is granted no
  `node/write-files`: a change to the setup is the setup's own, in its
  chat.
- **Making a workspace is all Code does.** Setting it up is the package's
  that runs workspaces (`stadeum/pods`, on strut's `on: created:
  Workspace`), and a new repository's webhook is its forge package's (`on:
  created: Repository`). This package names neither.
- **A rename keeps the node.** The `Workspace` keeps its `ref_id`, so what
  other packages keep on it (pods' `.pod/`, as files on the node) stays,
  and its page takes the new name.
- **A workspace's page is a Concept, not a field.** The `Workspace` node
  keeps its `name`, Set up's `note`, its `folder` and its `INCLUDES` links alone. What its systems are and
  how they connect is the Concept `<workspace> workspace` (`hive
  workspace`), which `stadeum/pods` writes at the bake, under `Codebase`
  and `Pod`: a Mermaid diagram, the system in words, how to run it. Only a
  baked workspace has one, so the `Code Change` page reads it as a sign
  that the workspace is ready. `repositories` finds each workspace's page
  by that name (`graph/find`) and gives it as `page`; the Code app links to
  it in strut's Knowledge app (`appLink("strut/knowledge", { node: <its
  ref_id> })`). The step that deletes a workspace deletes its page first,
  through strut's `graph/delete-node` like the node (soft: the history
  keeps it).
- **0.6's `main`.** A `Workspace` made by 0.6 or before may carry `main`.
  Nothing reads it, `check` clears it, and the type keeps it declared so
  those nodes read as before.

Finding the chat about a workspace needs strut's `conversation/list
{ about }`, from a package's page (stakwork/strut#858, `plans/package-seams.md`
§7). A strut without it refuses a package's page every chat: Code then
opens no chat and shows no chat link, and says so after Set up. **Do not
promote 0.8.0 to `stable` until stakwork/strut#858 is merged and
released.**

It requires no secret of its own, and a strut with the package seams of
stakwork/strut#851 (`git/repositories` and `git/pull-request`), besides
`git/remote-head` (stakwork/strut#798) and the grant of strut's own
steps with `git/push`'s guards (stakwork/strut#800 and #802). A strut
without `git/pull-request` refuses the install, since `job:` grants it. Do
not promote this to `stable` until #851 is merged and released: the
Software bundle follows `stable`.

## Recent Workspaces

Strut opens each orchestrator and job turn with `Recent Work`
(stakwork/strut#886, its `plans/recent-work.md`): what the person most
likely means, so "the stadeum repo" is matched before anything is
searched or asked. A package adds a list by shipping a page under it that
names a read step. This one's is `Recent Workspaces`, whose `step`,
`stadeum/code/recent`, strut runs as the person:

- **Every workspace, with its repositories** as `host/owner/name`, as
  strut's own `Recent Jobs` names them. A workspace is the box's, not one
  person's, so a new person sees them all.
- **The ones the person chatted about first.** A chat about a workspace
  is the one the package that sets it up starts at Set up (strut's
  `conversation/list`, each chat's `about`), and `at` is the newest. Then
  the rest by name.
- **Where one is set up on this computer,** `set up in <folder>`, when
  it has a `folder` (below), so a turn works there. The page's own text
  leaves it out: every box shows that text in every turn, and a box
  never has a folder.
- **Ordered by the day alone,** which is what strut shows. Strut sends the
  section again only when its text changes, so a chat later the same day
  sends nothing new.

The page's text says how to find the rest: `stadeum_code_repositories`
for every workspace, `git_checkout` for a repository. It names a tool the
job agent has; the orchestrator matches the name and puts the repository
in the job's `repos`.

## A Code Change job

A job's `kind` names a page under strut's `Job`, and every turn of the
job opens with that page (strut's `job` workflow). Strut's orchestrator
lists the kinds by their descriptions and picks `Code Change` for a
request to change the code of one of the box's repositories; a question
about the code is not one. The page tells the job's agent, in the order
it acts:

1. **Find the repository** with `repositories`: in a workspace, among what
   the person's accounts reach, or by the address they gave. With several
   and none named, it asks. It calls it even when the launch already
   checked the repositories out, since its workspaces decide where the
   work runs. Before it changes the repository it follows the
   repository's own rules for agents (`AGENTS.md` or `CLAUDE.md` at its
   root, and the docs they point to): strut's own agent loads neither by
   itself, and a job that never read strut's once wrote a model's
   wording into code its `AGENTS.md` keeps on Concept pages.
2. **Where it runs**, decided before the work is planned. A workspace
   holding the repository that has a `folder` is set up on this
   computer: the agent works as the `Local Stack` page says (the
   `stadeum/local-stacks` package, for a strut on a person's own
   machine), in worktrees of its own beside the person's clones, so
   several jobs work at once. Else a pod
   whenever a ready workspace holds the repository, however small the
   change, so the person sees it working (the owner's rule, 2026-11-25:
   a small visual change came back from a checkout untested, where a
   screenshot would have shown it). With none ready, one test: can a
   person tell whether the change is right from its diff alone? A
   colour, a size, a label or wording is small, and no workspace is set
   up for it. Anything only running it can judge is deeper. A checkout
   in the job's directory installs, builds and tests nothing, and a
   brief that says to run the tests says what to run, not where
   (2026-11-23: a job on the stakwork box ran `yarn install` in strut's
   own container, its brief from the chat turn saying to run the tests).
3. **A small change with no ready workspace needs no pod and no tests**:
   `git_checkout` into the job's directory,
   the edit, then `git_push` from the absolute path the checkout returned,
   to a new branch, as the person. Then `git_pull_request`, which opens it
   with the step of the forge that serves the repository's host. With
   none, the reply says the branch is pushed and where. One that turns out
   deeper moves to a pod, and the reply says why.
4. **On a pod** from `stadeum/pods`, claimed for a workspace: the
   smallest ready one (baked: it has a page) that holds the repository,
   else, for a deeper change, the smallest that holds it. When none does, the agent
   makes one with `workspace` and sets it up in the same job. Its first
   message names the workspace and why, so the person can correct it in
   words. The page doesn't restate how to work in a pod: it sends the agent
   to the pods package's `Pod` page, another kind under `Job`, which it
   opens by name. The app and its tests run there, what the agent saw in
   the browser comes back in its artifacts (the form is the `Job` and
   `Pod` pages' and strut's browser steps': a screenshot, a walkthrough),
   and the pod's `git` pushes and opens the pull request. A workspace's setup (`.pod/`) is the
   workspace's, kept on the box at the bake: it goes in no pull request.
   Without the pods package, or when the claim fails, the change is made in
   the checkout, and the reply says plainly that nothing was run here.
5. **It ends in a pull request as the person**, on a new branch, never a
   push to the default branch; a later turn's change lands in the same
   pull request. The pull request is against the default branch, never
   stacked on another, whatever the brief asks: work that needs an
   unmerged change goes in that pull request (the owner's rule,
   2026-12-04: a chat turn's brief said to split a change into stacked
   pull requests, and the job did, stakwork/strut#1069 and #1070). An
   item of a plan (strut's `Plan` page, stakwork/strut#809) works on the
   branch its brief names, the plan's one branch in that repository, and
   opens a pull request only if none is open, so a plan ends as one pull
   request per repository. When the branch can't be pushed (the person's
   account for that host isn't connected to the box, or can't push
   there), the reply says so in plain words and hands over the diff.
6. **The pull request's checks** run the change where nothing here can:
   an Android build on a pod without Android, or any change made without
   a pod. The agent reads them with the forge's tool (`github_pr_status`,
   which `stadeum/github` grants): still running, it says so and doesn't
   wait; failed, it reads why (`logs: true`, each failed job's log in a
   file it searches), fixes it on the same branch and pushes; passed, it
   says what they ran. What reviewers said is `github_fetch_pr`'s.

The page names each tool as the job agent sees it on a box: a step's
type with every `/` and `-` made `_` (`git/pull-request` is
`git_pull_request`, `stadeum/code/workspace` is `stadeum_code_workspace`).

The page carries no claims or cases yet. Strut records the `claims:` of
its own pages at boot, not a package's at install, and a case for this
page would be a coding job, which a trial doesn't run.

**The push and the pull request.** The package grants the job agent
strut's own `git/push` and `git/pull-request` (`job: tools: [repositories,
workspace, git/push, git/pull-request]`). Strut's `git/push` holds its own
lines for every caller (stakwork/strut#802): it never pushes the remote's
default branch, cannot force, and pushes only a working copy
`git/checkout` made for the run or its job, by its absolute path. It
pushes as the job's person, with their own token for the repository's
host. `git/pull-request` calls the pull-request step that the forge
package serving the repository's host names on its `provides.git` entry
(stakwork/strut#851), as the same person. Neither asks first (not in
`approve:`, where only `promote` is): the pull request opened on the branch is the person's
review, and a push waiting on their yes would end the turn before the
pull request could be opened. This package names no forge.

## Environments

An environment is where the box's software runs, such as staging or prod:
one per name for the whole box, each workspace using some. It names the
image `tag` it runs, the `branch` it runs, and whether it takes
pre-releases. A repository says how it `ships`:

- **image**: a build published to a registry (its `image` address, such
  as `ghcr.io/acme/app`), read at the environment's tag. The registry is
  asked for the tag's manifest and its config, whose
  `org.opencontainers.image.revision` label is the commit it was built
  from: any registry answers the same way (ghcr, Docker Hub, the clouds'),
  with an anonymous pull token, so a public image reads and a private one
  says so.
- **branch**: the environment's branch, as a box follows a strut package
  at `@stable`.
- **release**: its newest version tag (`v1.4.0`), or its newest
  pre-release (`v1.5.0-rc.1`) where the environment takes them.

A branch and a release are read through strut's `git/remote-refs`
(stakwork/strut#1097), as the person asking, with their own token for the
repository's host. Nothing is kept: each cell is read when the table or
the job agent asks (`stadeum_code_environments`).

**What waits.** Each cell is compared with the cell on its left in its
workspace, and the first with the head of the repository's default branch
(`main` is not an environment). What the left has that it lacks is
`waiting` for it; what it has that the left lacks is `only` on it, such as
a fix made straight on prod. Two cells with the same commit are not
compared, and a cell with a problem, or whose left has one, says nothing.
A workspace that uses prod alone compares prod with the default branch,
so each workspace gets its own cells. The commits come from strut's
`git/compare` (stakwork/strut#1098): git alone, first parent only, so a
merged pull request is one line, read as the person asking. A line is the
pull request's title as a forge's release notes list it, with no forge's
API: a merge's first line of body ("Merge pull request #1092 from …"
carries the title there), else the subject, a squash's "… (#1092)". Its
number is the one the text gives. A job's lists hold at most `limit` (20
unless asked), beside how many in all.

"Is #1092 on prod?" is `environments { repository, commit }` with the pull
request's merge commit: each of that repository's cells says whether it
`has` it, and `commit.has` whether its default branch does (merged). A
commit belongs to one repository, so only its remote is asked.

On a strut without `git/compare`, every cell still reads, and the answer's
`problem` says what is missing.

**Promote.** `promote { repository, environment }` moves one repository
in one environment to what the environment on its left runs (the first:
the head of the default branch). The left is the environment before it in
the workspaces that hold the repository and use that one; where they
disagree (one goes straight from the default branch to prod, another
through staging), Promote is refused and names them. It is an
admin's act: the Code app's **Promote to prod**, in the list of what
waits, shown to an admin alone (`repositories` says `admin` beside
`may`), or the job agent's call, which is a card (`approve:`) that only an
admin of the server accepts (`approver: "admin"`). Another app's page, a
preview, a workflow's step and an agent's own call are refused. It runs
as the person who pressed or accepted it, with their own token.

- **A branch** is moved with git by strut's `git/move-branch`
  (stakwork/strut#1121), on any git host, only from the commit its cell
  read, so a branch moved since is refused, not overwritten. It is
  refused while the environment has commits only it has ("1 only on
  prod: merge it into main first"): moving would drop them. On GitHub a
  move across a change to the workflows needs a token that may change
  them (a GitHub App's Workflows permission).
- **An image or releases** runs the repository's `promote` workflow on
  its default branch through strut's `github/dispatch-workflow`
  (stakwork/strut#1119), GitHub only for now. It takes the same inputs on
  any forge: `version` when the cell on the left shows one (an image's
  version label, a release's tag), else `commit`, the full sha, and for
  an image `channel`, the environment's tag; any other input has a
  default. `ships { promote }` names it (`promote-image.yml`); a branch
  needs none. Never an image's first environment: its tag (`latest`)
  moves each time the image is published.

Promote reads no checks: the list of what goes is what a person looks at
before pressing. The plan is `PLAN.md` (stakwork/strut-code#23); where
each environment runs (the boxes on each tag) comes later.

## Versions

- **0.17.0** **Map its features**, the fourth of a repository's
  code-index switches in the Code app, after Document it, Index its code
  and Describe its code: stadeum/code-graph 0.8.0 writes a Concept for
  each of the repository's features, `<Feature> (owner/repo)`, under its
  own Concept, and keeps them up as its pull requests merge. Like
  Describe its code it waits for the index; turning it on turns Document
  it on, and the dialog shows both from code-graph's answer. Under the
  switch: how many features, the day of the newest change read, the
  changes left for the next sweep and what it has spent, or *Waiting to
  be mapped*; turned off, the features stay, and so does what it says of
  them. A code-graph from before 0.8.0 says nothing of it, and the switch
  is not shown. Turning it on first asks two things of the first list,
  read only then: how many days back it reads (10 unless changed) and its
  detail, by the repository's size, fewer features or more; **Turn on**
  sends them with the switch (`lookback_days`, `feature_detail`), and
  Cancel, or the switch turned back off, leaves it off. Once the first
  list is made, turning it on again asks nothing. `Codebase` names the features' pages. Also: a chat's
  `about` is read as strut now lists it, the nodes the chat is linked to
  (one ref_id from an older strut), so the chats about a workspace again
  order `Recent Workspaces` and link from its card.
- **0.16.0** **Document it**, first of a repository's code-index
  switches in the Code app: stadeum/code-graph 0.7.0 writes the
  repository's own Concept, `owner/repo`, from its README, AGENTS.md and
  manifests, under `Codebase` and its workspaces' Concepts, and keeps it
  up as they change. Under the switch: the Concept and the commit it was
  read at, *Waiting to be documented*, or that someone edited it and it
  is left as it is. A code-graph from before 0.7.0 says nothing of it,
  and the switch is not shown. `Codebase` and `Repositories` name the
  repository's Concept.
- **0.15.0** The `Code Change` page's section 2 is now **Where it
  runs**: a workspace holding the repository that has a `folder` sends
  the job to the `Local Stack` page. To stay under strut's 6,000
  characters for a kind's page (5,992 now), it drops wording said
  elsewhere: what `reachable` is (the tool says), that `git_pull_request`
  opens as the person (the page's first line says), and an example. The
  `repositories` tool lists a workspace's `folder` in its output and
  description (the value was already there).
- **0.14.0** A workspace's `folder`: where it is set up on the computer
  strut runs on, when that is a person's own (an absolute path, a folder
  that lasts with its repositories side by side). `stadeum/code/workspace`
  takes it (`""` takes it off), in the first write when the workspace is
  made with one, and `Recent Workspaces` says `set up in <folder>`, so
  every turn knows where each one is. A box leaves it empty.
- **0.13.2** **Index its code** reads as off unless code-graph says it is
  on: from stadeum/code-graph 0.4.0 a repository is indexed only once a
  person turns it on, and one over its size limit says "too large to
  index" under the switch.
- **0.13.1** No Promote on an image's first environment (staging, at
  `latest`): its tag moves each time the image is published, and its
  workflow would be handed that tag. The button is hidden there and the
  step refuses it.
- **0.13.0** A repository's settings have a second section on a box with
  stadeum/code-graph: **Index its code**, on unless turned off, and
  **Describe its code**, off until turned on, each a switch that acts at
  once, with where it stands: the commit indexed and its nodes, or why a
  pass failed; what the first descriptions would cost, then whether they
  are up to date and what they have cost. The app grants code-graph's
  `indexes` and `settings`, each by a glob that names it alone, so Code
  still installs on a box without code-graph; there strut refuses the
  call and the section is not shown.
- **0.12.0** Promote: `promote` on `Repository` (set with `ships`, for an
  image or releases), the `promote` step, an admin's act (the Code app's
  **Promote to prod** in the list of what waits, or the job agent's card,
  which only an admin accepts), `admin` on `repositories`' answer to a
  page, and the settings' **Promote workflow** field. A branch is moved
  with strut's `git/move-branch` (stakwork/strut#1121), an image's or a
  release's workflow started with `github/dispatch-workflow` on an
  admin's click (stakwork/strut#1119). **Do not promote 0.12.0 to `stable`
  until strut's `stable` has both.**
- **0.11.1** The Code app's card has two tabs, **Repositories** (the list
  as before 0.11.0) and **Environments** (0.11.0's table), so a workspace
  with an environment keeps its list. What waits stays on the card's top
  line on either tab; Edit environments is on the Environments tab and
  ends when the card leaves it. A repository's name opens its settings,
  one dialog with a section for each thing the box does with it: How it
  ships first, opening on Image for one that ships no way yet. Its chat,
  page and files move into the card's ⋯ menu, beside Add repositories,
  Rename and Delete. In Edit environments, "Not shipped" is underlined,
  under the name and in the row's cell, and both open the settings.
- **0.11.0** Environments: the `Environment` type (one per name for the
  whole box, linked from each workspace that uses it by `DEPLOYS_TO`),
  `ships` and `image` on `Repository`, the `environments`, `environment`
  and `ships` steps (the job agent's tools too), and the Code app's table
  on each workspace's card. A branch or a release is read with strut's
  `git/remote-refs` (stakwork/strut#1097): on a strut without it, those
  cells say so and images still read. Each cell also says what waits for
  it and what is only on it, by pull request, through strut's
  `git/compare` (stakwork/strut#1098), and with a `commit`, whether it
  has it: on a strut without it, the cells read and the answer says why
  no more. The card is that table, with what waits on its top line, a
  list under a row with Copy as notes, and the controls behind Edit
  environments. **Do not promote 0.11.0 to `stable` until
  stakwork/strut#1097 and stakwork/strut#1098 are merged and released.**
- **0.10.6** The `Code Change` page: a pull request is against the
  default branch, never stacked on another, whatever the brief asks;
  work that needs an unmerged change goes in that pull request. Two
  examples are cut to keep the page under the 6,000 characters strut
  shows (a Rust toolchain; what a bare pod is, and which platforms a pod
  lacks), and the last rule of §5 is worded shorter.
- **0.10.5** The `Code Change` page's description: a change to a package
  opened here or installed by a person is not a code change, but is made
  on the server, as strut's `Packages` page says (stakwork/strut#1065). A
  package a subscription follows is still a code change in its
  repository. In the description, which a job and the orchestrator see
  in their list of kinds, so the page stays under the 6,000 characters
  strut shows.
- **0.10.4** The `Code Change` page: before changing a repository, the
  agent follows its rules for agents (`AGENTS.md` or `CLAUDE.md`, and
  the docs they point to). Three phrases are cut to keep the page under the
  6,000 characters strut shows.
- **0.10.3** The Code app's picture in the package store:
  `apps/code/screenshots/cover.png`, named in `app.yaml`'s `screenshots`.
  The store shows its centre square on the app's card. A strut from
  before 2026-11-12 (stakwork/strut 437234f5) refuses an `app.yaml` with
  `screenshots`.
- **0.10.2** The `Code Change` page: a change of any size goes on a pod
  when a ready workspace holds the repository, and what the agent saw in
  the browser goes in its artifacts. A checkout is left for a small
  change with no ready workspace. Three phrases are cut to keep the page under
  the 6,000 characters strut shows.
- **0.10.1** The `Code Change` page: an item of a plan uses the branch its
  brief names and opens a pull request only if none is open (strut's
  `plans/orchestrator-plans.md`, "Outside this repo"). Two phrases are
  cut to keep the page under the 6,000 characters strut shows. Like
  0.10.0, not for `stable` until stakwork/strut#886 is released.
- **0.10.0** The `Recent Workspaces` page under strut's `Recent Work`, and
  its read step `stadeum/code/recent`: every agent turn opens with the
  box's workspaces, the ones the person chatted about first. Needs
  stakwork/strut#886: on an older strut there is no `Recent Work` to hang
  under and the page is left unattached, and on a graph whose `Concept` type
  jarvis seeded, strut keeps no `step`, so the page shows its text with
  no list. **Do not promote 0.10.0 to `stable` until stakwork/strut#886
  is released.**
  The `Code Change` page loses the merge conflict 0.9.0's last commit
  left in it, keeps that commit's paragraph on clean, generic code, and is
  tightened to fit the 6,000 characters strut shows of a kind's page.
- **0.9.0** Each workspace's card links **its files**: what packages keep
  on its node, such as its setup (pods' `.pod/`), each version, read only
  (strut's `node/files`, granted to the Code app's page).
- **0.8.1** The links to a workspace's chat, right after Set up and on its
  card, open Jamie as the page, not in the host's side panel (`appLink`'s
  `open: "page"`, from strut's kit). On a strut whose kit has no `open`,
  they open beside, as in 0.8.0.
- **0.8.0** Set up lands in a Jamie chat (stadeum's `plans/software.md`
  rows 26 and 27, §14.4):
  - Set up, the default's and New workspace's Create, takes optional
    Additional information, kept on the `Workspace` as `note` (declared
    on the type, and in the `Repositories` page's contract).
  - Right after Set up, the app looks for the person's chat about the
    workspace (strut's `conversation/list { about }`) for a few seconds
    and opens Jamie there, or the card says no chat turned up.
  - Each card links the viewer's chat about its workspace.
  - `repositories` gives each workspace's `ref_id` and `note`.
  - Needs stakwork/strut#858 for the chat; without it, no chat and no link.
- **0.7.0** The Code app is about making workspaces (stadeum's
  `plans/software.md` §14.4, revised 2026-11-23):
  - New workspace, from what the viewer's forges reach or by address;
    add, take out, rename and delete on each workspace's card. Add a
    repository, Workspaces… and Make main are gone.
  - Anyone makes workspaces, as themselves (the owner's rule).
  - A workspace has no main repository. A repository is the box's while
    it is in a workspace.
  - While the box has no workspace, the Code app suggests the default
    one and writes it only when someone presses Set up (the owner's
    rule).
  - The `workspace` job tool. `repositories` also lists what the forges
    reach.
  - `Code Change` opens the pull request with `git_pull_request`, picks
    the smallest ready workspace for a deeper change or makes one, and
    says which in its first message.
  - Needs strut's package seams (stakwork/strut#851).
- **0.6.2** `Code Change` §6: checks still running when the turn ends
  aren't waited on. If they fail later, strut sends the job one turn to fix
  them, once per pull request (stakwork/strut#835's `job/pr-checks`, run by
  stadeum/github 0.3.0's schedule), and the page says so.
- **0.6.1** `Code Change` §4 says what a pod is for:
  - A tool the build needs that the pod can run goes in the workspace's
    image (`.pod/`'s `Dockerfile`, then bake), not one job's shell.
  - An app a pod can't run (a phone app; a platform or an architecture
    it lacks) is changed in a checkout, and the pull request's checks run
    it.
  
  The case behind it: a one-line Android change with a unit test went to
  a bare arm64 pod. The agent installed the SDK there, ran `aapt2` under
  qemu, then hit Robolectric's "not supported on Linux (aarch64)".
- **0.6.0** The `Code Change` page reads the pull request's checks after
  opening it: CI is where a change runs that nothing here can, so a
  failed check is the agent's to read and fix, and a change is called
  tested only on what it saw pass. The tools are `stadeum/github` 0.2.0's.
- **0.5.0** The `Codebase` root page. `Repositories` says that a
  workspace's page is the Concept `<workspace> workspace`, written by
  `stadeum/pods` at the bake. `repositories` gives each workspace's
  `page`, the Code app links to it in the Knowledge app, and a workspace
  that goes takes its page with it.
- **0.4.0** The job agent is granted strut's `git/push`, so a small
  change ends as a pushed branch and, where the box has a pull-request
  tool, a pull request. The `Code Change` page names each tool as the
  agent sees it, pushes from the checkout's absolute path, and says what
  to do with no pull-request tool. The Code app fills an admin's Add field
  from the `add` it is opened with.
- **0.3.0** Private repositories, read as the person through strut's
  `git/remote-head`.
- **0.2.0** The `Code Change` page.
- **0.1.0** The list, its workspaces, the Code app, `check`, `ingest` and
  the `repositories` tool.

## Installing it

A box follows the `stable` branch:

```text
git+https://github.com/stakwork/strut-code@stable
```

With the deployment key, as a subscription (it moves when `stable` does):

```bash
curl -X PUT $STRUT/packages/subscriptions/code -H "authorization: Bearer $KEY" -H 'content-type: application/json' -d '{"ref":"git+https://github.com/stakwork/strut-code@stable"}'
```

Or once, by a person, who then owns its workflows, so `check` runs as them:

```bash
curl -X POST $STRUT/packages/install -H "authorization: Bearer $KEY" -H "x-strut-actor: $ME" -H 'content-type: application/json' -d '{"ref":"git+https://github.com/stakwork/strut-code@stable"}'
```

It needs a strut with a graph (Neo4j, or a LadybugDB file): its types are
refused on a filesystem workspace. `check`'s schedule runs as the owner of
the `check` workflow; with none (a subscription's install, today), it runs
nothing until an admin gives the workflow an owner.

## Developing it

`package.test.ts` installs this directory into a strut started in the test's
own process from a checkout of stakwork/strut, on a LadybugDB file, and
drives it as the Code app (people making and changing workspaces, and an
admin's call from another app), the schedule and the job agent do. It
launches a job of the kind `Code Change` and checks that the turn opens
with the page and holds `stadeum_code_workspace`, `git_push` and
`git_pull_request`; the model is stood in for (strut's
`registerModelWrapper`), so no key is needed. For a small change the
stand-in is scripted (strut's mock model) along the page's path: it lists
the repositories, checks the private one out into the job's directory,
edits and stages it, is refused its default branch, pushes a new branch
with the person's own token, and opens the pull request through strut's
`git/pull-request`. The default workspace is suggested from what the
viewer's forges reach while the box has none, written only at Set up, as
the person who pressed it, and never by `check`. A workspace
is renamed in place (the same node, its page renamed) and deleted with
its page and the repositories in no other; a workspace's page is written
under `Codebase` as pods writes it at the bake. Set up's note is on the
`Workspace` when a stand-in for pods' `setup` reads it from its `on:
created: Workspace` run, as the person who pressed it, and never the last
Set up's on a workspace made again; the Code app's page is granted
strut's `conversation/list`, and finds no chat on a strut without
`about` (`apps/code/src/chat.ts`, read by the test as the page reads it).
It reads the files another package keeps on a workspace's node, each
version, through strut's `node/files` as the page does
(`apps/code/src/files.ts`), and is refused `node/write-files`.

It reaches github.com, for public repositories. A private one is served
from the test's own machine over http behind a token, its https address
pointed there by git's `insteadOf` (strut's `test-util/git-remote.ts`),
and a stand-in forge package serves that host: its token
(`provides.git`), its `repositories` step (what a person's token reaches
there, each `picked`) and its `pull_request` step. A private repository
goes in a workspace with the person's own token and is refused without
it, then is checked as the `check` workflow's owner, with a `problem`
naming them when they have none. No real token is read.

```bash
STRUT_DIR=../strut npm test
```

`STRUT_DIR` is a strut checkout with its install (`yarn install
--frozen-lockfile --ignore-scripts`, and the same in `kit/`), with the
package seams (stakwork/strut#851), `git/remote-refs`
(stakwork/strut#1097) and `git/compare` (stakwork/strut#1098). `.github/workflows/checks.yml` runs
it on every pull request and push to `main`: against strut's `main` once
it has `git/repositories`, and until then against #851's branch,
`plan/package-seams`.

To try the app, install the checkout into a strut of your own:

```bash
curl -X POST $STRUT/packages/install -H "authorization: Bearer $KEY" -H "x-strut-actor: $ME" -H 'content-type: application/json' -d "{\"ref\":\"file:$PWD\"}"
```

## Releasing it

A merge to `main` changes no box. `stable` moves only when someone runs the
`promote` workflow with a commit on `main` whose checks passed; a rollback
is the same run with an older commit:

```bash
gh workflow run promote.yml -R stakwork/strut-code -f commit=<sha>
```

The first run makes `stable`.

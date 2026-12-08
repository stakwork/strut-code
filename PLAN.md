# Environments: what each one runs

> **Status (2026-12-08): items 1 to 4, 6 and 7 of §6 are built and merged
> (stakwork/strut#1097, stakwork/strut-code#24, stakwork/strut#1098,
> stakwork/strut#1119, stakwork/strut#1121); item 5 (Promote) is built on
> stakwork/strut-code#28.** Promote is
> an admin's (the owner, 2026-12-07), which answers open question 5
> (proposed); every promote workflow takes the same inputs, on any forge
> (row 17); and a branch is promoted by moving it, as whoever presses the
> button, with no workflow (row 18, open question 4: the owner's, both
> 2026-12-07).
> Item 4 went in on item 2's pull
> request, not one of its own (the owner, 2026-12-06: *"you can 'stack' -
> just keep on the same PR. No need for new prs for the same part of the
> plan"*). The
> rulings are the owner's, dated; the rest is proposed. Read against
> stakwork/strut-code `main` @70cef26 and stakwork/strut `main` @9603d68,
> and from the stories on against stakwork/strut-code#24 @b71f344 and
> stakwork/strut `main` @ab6dfffa, and Promote's admin rule against
> stakwork/strut-code `main` @54d9534 and stakwork/strut `main`
> @e9950222, and moving a branch against stakwork/strut-code `main`
> @efa02de and stakwork/strut `main` @6bdb84f4. This file sits at
> the top of the repository, not in a `plans/` folder, because strut refuses
> a package with a folder it does not know (`readPackage`,
> src/packages/format.ts), as stakwork/pods keeps its `PLAN.md`.

## The ask

The owner wants to see what is running in each environment a person sets
up (staging, prod, or whatever names they pick), generic across deployment
setups, and built for our own setup first:

- many repositories: strut, stadeum, sphinx-voice, mothership, the Sphinx
  daemon, the strut packages, sphinx-rs and Peel;
- two tags on the images: `latest` (every publish) and `stable` (moved by a
  promote);
- two environments: staging, whose boxes follow `latest`, and prod, whose
  Stadeum boxes follow `stable`.

The question behind it: which pull requests got into prod.

## The stories

The first three and the seventh are the owner's (2026-12-06). He confirmed
the rest, and which come first, the same day (*"Stories look right"*).

**The first build**

1. Asking Jamie "is strut#1092 live on prod?" The answer is one of three:
   it is; it merged and is waiting on staging; it has not merged.
2. Seeing quickly how far behind an environment is: the pull requests
   waiting for it, by title, as GitHub's "Generate release notes" lists
   them. For a whole workspace: "what's waiting for prod?"
3. Promoting a repository to prod: see the pull requests that go, press
   Promote, and keep that list as the notes of what went. Only an admin
   of the server promotes (the owner, 2026-12-07).
4. "Set up staging and prod for this workspace": Jamie reads the
   repositories and fills them in. Nobody fills a form.
5. A repository with one environment: "is it live?" works, with no
   Promote.
6. A fix that went straight to prod: prod shows what staging lacks, and
   nothing breaks.

**Later**

7. What a box really runs: "is it live on this server?", on another
   Stadeum, on Vercel, AWS or Fly. The owner, of this server: *"thats not
   really the most important thing to know"*. It comes with deployments
   (the last section).
8. "Which boxes haven't picked up the last promote?"
9. "Tell me when #1092 reaches prod."
10. "What changed on prod since Monday?", and putting prod back to what it
    ran before. Both need each cell kept as it moves (open question 1).
11. Promoting a whole workspace at once.

**Out**

12. Promoting part of what waits: "up to #1090 but not #1092".
13. An order between repositories: "not strut-code 0.11.0 before the strut
    it needs".
14. Freezes, canaries. (Who may promote was here: it is now an admin,
    story 3.)

## Decided

| # | Question | Answer | Status |
| --- | --- | --- | --- |
| 1 | Where it lives | **In this package**, beside workspaces and repositories, so a person tracks them in one place. Strut gains no seam for it | owner (2026-12-06: *"you want to track ones in one cohesive place right?"*) |
| 2 | How it is stored | **A graph type, `Environment`** | owner (2026-12-06: *"This is a core thing that a software engineer deals with (repos, workspaces, environments)"*) |
| 3 | What an environment is | **A name pointing at a version of each repository**: the image tag it runs, the branch it runs, and whether it takes pre-releases (§1) | proposed |
| 4 | One per name, or one per workspace | **One per name, for the whole box**, keyed by its name as a workspace is. Each workspace links to the ones it uses (§1) | owner (2026-12-06) |
| 5 | Choosing the source | **Per repository, the kind of source**: an image, its branches, its releases, or not shipped. A kind is a value of the repository's `ships` field, not a node type. The registry is in the image's address, as a forge is in a repository's (§1) | proposed: the owner asked for *"select your image source? (ghcr, dockerhub, etc)"*; releases are the owner's (2026-12-06) |
| 6 | Reading an image tag | **This package's own step**, over the registry's API, which is the same on every registry, so any one reads by its address: ghcr, Docker Hub, Harbor, the clouds'. No GitHub API (§2) | owner (2026-12-06): asked whether it should be a package of its own, no, as long as it is *"super generic (and we can add other ones like harbor later, right)"* |
| 7 | Reading a branch or a release | **A new strut step, `git/remote-refs`**: a remote's branches and tags with their commits, as `git ls-remote` lists them, on any git host (§2) | proposed: a small strut change |
| 8 | Read live or kept | **Read live**, when the app shows the table and when Jamie asks (open question 1) | proposed |
| 9 | Promote | **A Promote in the list of what is waiting, and Jamie's card for the same act**, both an admin's (row 16): it moves the environment to what the environment on the left runs, a branch by moving it (row 18), an image by the repository's own promote workflow (row 17) (§3, §4) | proposed: the owner asked *"where is promote button?"* (2026-12-06) |
| 10 | "Is this pull request live?" | **`environments { repository, commit }`** says, for each environment, whether it has that commit, on a new strut step, `git/compare` (§2, §4) | proposed: the owner (2026-12-06: *"The real UX is being able to ask Jamie if a PR is live on prod or staging"*) |
| 11 | The table | **The workspace's own list of repositories, in words**: each cell names what its environment reads (`:latest`, `@main`) and says *Up to date* or how many pull requests wait for it. Pressing the count lists them (§3) | owner (2026-12-06): of the table of commits, *"it doesn't actually look that useful"*; of a drawing with lines and dots, *"not super intuitive yet"*; of this one, drawn, *"that screenshot is good ya"* |
| 12 | What it answers first | **The six stories of the first build** (the stories, above). What a box really runs is later, with deployments | owner (2026-12-06: *"Stories look right"*) |
| 13 | Its names | **No name is built in.** A workspace's environments are whatever a person names them, in their order, one or many. `main` is not one: the first is compared with the head of the repository's default branch, whatever it is called (§2) | owner (2026-12-06: *for us "main" is "staging"!*); what the first is compared with is proposed |
| 14 | What is waiting | **The commits between two cells, read with git** by a new strut step, `git/compare`, on any git host. Each shows as its pull request's title (§2) | proposed: the owner's second story (2026-12-06: *"seeing quickly how far behind a repo is"*) |
| 15 | Generic, or not here | **Reading needs only git, or a registry's standard API**: no GitHub, and no images for a repository read from a branch or its release tags. What belongs to one vendor is a package of its own (§5d). The one piece that is GitHub's is the workflow Promote runs for an image (§5b); a branch is promoted with git alone (row 18) | owner (2026-12-06: *"i want this to be useful but only if its generic. If its too specific it should be in a separate package, not Code"*) |
| 16 | Who may promote | **An admin of this server**: the button shows to an admin alone, and only an admin accepts Jamie's card. Strut already knows both: `AppRef.admin` on a page's call and `StepDef.approver: "admin"` on a proposal (§3, §4) | owner (2026-12-07: *"promote via UI (would be admin-only)"*); how strut lets the click run is proposed (open question 5) |
| 17 | What a promote workflow takes | **One rule for every repository, on any forge**: whatever the repository's CI runs to promote an image (or a release), named in `promote`, started on the default branch with `commit` (or `version` when the cell shows one) and, for an image, `channel`. Any other input has a default. On GitHub it is a workflow; another forge's comes from that forge's package (§1, §5b). A branch has none (row 18) | owner (2026-12-07: *"Yes, add it"*, then *"Yes, reword it"* so it is no one forge's) |
| 18 | Promoting a branch | **Promote moves the environment's branch itself**, to the commit the environment on its left runs, with git, as whoever presses the button: their own token. No workflow, and no `promote` to set. A new strut step, `git/move-branch` (§4, item 7). It answers open question 4 | owner (2026-12-07: *"lets do version 2 (whoever pushes the button uses their own token)"*; the Stadeum GitHub App *"has both Actions and Workflows"*, so a person's token may move a branch across a change to the workflows) |

## 1. Environment, and how a repository ships

**An environment** is one of the box's, keyed by its name as a workspace
is: `prod` is one node, whichever workspaces use it. Each workspace links
to the environments it uses, `Workspace -[DEPLOYS_TO]-> Environment`:

| Field | Holds |
| --- | --- |
| `name` | The person's word for it: `staging`, `prod`. Lowercase letters, digits, `.`, `_` and `-`, as a workspace's name is |
| `tag` | The image tag it runs: `latest`, `stable` |
| `branch` | The branch it runs, for a repository that ships as a branch: `main`, `stable` |
| `prerelease` | Whether it runs a repository's newest pre-release, for one that ships by releases: true for staging, absent for prod |
| `order` | Its column, left to right: the one closest to the code first |

- **One per name** (the owner's ruling, 2026-12-06). An environment's tag,
  branch and pre-releases hold for every workspace that uses it, so `prod`
  means one thing on the box, and a box in the later deployments section
  follows one `prod`. A workspace that needs other tags uses another name
  (`hive-prod`).
- **No name is built in** (the owner, 2026-12-06). `staging` and `prod`
  are ours: another box has `development`, `staging` and `production`, or
  `production` alone. A workspace uses one or many, in their `order`.
- **Names that clean to the same key are one.** strut lowercases a key's
  values and drops their punctuation, so `pre-prod` and `preprod` would be
  one node, as two such workspace names are. Code refuses a new name that
  cleans to one the box has, and says which.
- **When it goes.** As a repository leaves the box when it is taken out of
  its last workspace, an environment that no workspace uses any more is
  deleted.

**How a repository ships** is new fields on `Repository`: `ships` and
`image` with item 2 (§6), and `promote` with Promote (item 5):

| Field | Holds |
| --- | --- |
| `ships` | One of three words: `image`, `branch` or `release`. Absent: not shipped (sphinx-rs, Peel), and its row says so |
| `image` | The image's address with no tag, when `ships` is `image`: `ghcr.io/stakwork/strut`, `sphinxlightning/sphinx-voice` |
| `promote` | For an image (or a release): what the repository's CI runs to move an environment, on GitHub a workflow's file name, `promote-image.yml`. It takes what the rule below says, on any forge. Absent: no Promote (§3). A branch needs none: Promote moves it (row 18) |

The three are kinds of source, not node types: the values of a string
field, each a rule this package reads a cell by (§2). A kind a package
adds later (a Fly app, a Vercel project) would be another value (§5d).

- **`image`**: the environment runs a build of the repository published to
  a registry, at the environment's tag.
- **`branch`**: the environment runs one of the repository's branches, as a
  box follows a strut package at `@stable`.
- **`release`**: the environment runs one of the repository's releases: its
  newest, or its newest pre-release where the environment takes them. A
  release is a git tag named as a version (`v1.4.0`, `1.4.0`). One with a
  suffix (`v1.5.0-rc.1`) is a pre-release.

How a repository ships is a fact about the repository, so it sits on the
`Repository`, not on each environment. A **cell** (one repository in one
environment) is then:

- `<image>:<tag>` for an image, such as `ghcr.io/stakwork/strut:stable`;
- `<url>@<branch>` for a branch, such as `strut-code@stable`;
- the newest version tag for a release (`v1.4.0`), or the newest counting
  pre-releases (`v1.5.0-rc.1`) where the environment takes them.

Nobody types a cell. Our whole setup is two environments and how each of
nine repositories ships:

| Repository | `ships`, `image` | `promote` | staging | prod |
| --- | --- | --- | --- | --- |
| strut | `image`, `ghcr.io/stakwork/strut` | `promote-image.yml` | `:latest` | `:stable` |
| stadeum | `image`, `ghcr.io/stakwork/stadeum-ui` | `promote-images.yml` | `:latest` | `:stable` |
| sphinx-voice | `image`, `sphinxlightning/sphinx-voice` | `promote-image.yml` | `:latest` | `:stable` |
| mothership | `image`, `ghcr.io/stakwork/mothership` | `promote-image.yml` | `:latest` | `:stable` |
| sphinx (the daemon) | `image`, `ghcr.io/stakwork/sphinx-daemon` | `promote-daemon.yml` | `:latest` | `:stable` |
| strut-code, strut-github, strut-canvas, strut-workers, strut-pods | `branch` | (none: Promote moves `stable`) | `@main` | `@stable` |
| sphinx-rs, Peel | (none) | | | |

- staging is `{ tag: latest, branch: main, prerelease: true }`, and prod is
  `{ tag: stable, branch: stable }`.
- Nothing of ours ships by `release`. sphinx-voice and mothership publish
  on a release, but each release builds an image that carries its version,
  so their image cells show it (`0.43`).
- A repository with more than one image is tracked by one of them: strut by
  `strut` (strut-browser follows it), stadeum by `stadeum-ui` (ops is built
  from the same commit).
- sphinx-voice's and mothership's `latest` is their newest release, not
  their main: they publish on a release.

**Promoting a branch** (the owner, 2026-12-07, row 18, open question 4).
A repository that ships as a branch runs no workflow: Promote moves the
environment's branch (`stable`) to the commit the environment on its left
runs, with git, as whoever pressed the button, with their own token,
through a new strut step, `git/move-branch` (§4, item 7).

- It works on any git host the box has a token for, not GitHub's alone
  (§5b).
- A move across a change to the repository's workflows needs a token
  allowed to change them: on GitHub, an App's Workflows permission or a
  token's `workflow` scope. The Stadeum GitHub App has it (the owner,
  2026-12-07). A workflow's own token never does, so a workflow could not
  promote such a commit: strut-workers' promote failed so on 2026-12-01
  (its run 46756826556: *"refusing to allow a GitHub App to create or
  update workflow … without `workflows` permission"*).
- It moves the branch only from the commit the cell read (git's
  `--force-with-lease`), so a branch someone moved since is refused, not
  overwritten.
- While the environment has commits only it has (story 6, a fix that went
  straight to prod), Promote is refused and the list says why: "1 only on
  prod: merge it into main first". Moving would drop them. (Proposed.)
- It reads no checks: the list of what goes is what a person looks at
  before pressing (the owner, 2026-12-07, open question 7).
- Our package repositories' `promote.yml` and stadeum's
  `scripts/promote.sh` stay, for a person at a terminal. Code runs
  neither.

**What a promote workflow takes** (the owner, 2026-12-07: *"Yes, add
it"*, and that it belong to no one forge: *"Yes, reword it"*). For an
image (or a release), a promote is what the repository's own CI runs to
move an environment, started by Code on the repository's default branch,
as the admin who pressed Promote. `promote` names it; there is no set
name. On any forge it takes the same inputs, so Code never guesses them:

- **`commit`**: the full sha the environment on the left runs. **Or
  `version`**, when that cell shows one (an image's
  `org.opencontainers.image.version`, §2), as the cell shows it
  (`v0.5.3`, `0.43`). Code sends one of the two, never both.
- **`channel`**: the tag of the environment it moves (`stable`), for a
  repository that ships as an image.
- Any other input it takes has a default.

How a forge starts one is that forge's own:

| Forge | `promote` names | The inputs go as | Started by |
| --- | --- | --- | --- |
| GitHub | a workflow file with a `workflow_dispatch` trigger: `promote-image.yml` | the workflow's inputs | strut's `github/dispatch-workflow` (item 6) |
| Another (GitLab, …) | what that forge's package says | its own: on GitLab, a pipeline's variables | that forge's package (§5b) |

GitHub refuses an input a workflow does not declare (HTTP 422), which is
one reason Code never sends both `commit` and `version`. A promote that
does not fit fails on its forge's refusal, and the list shows that error
beside the button. Jamie, setting a workspace up, reads a promote's inputs
(on GitHub, its workflow's `workflow_dispatch` inputs) and sets `promote`
only on one that fits, and otherwise says what it lacks. Every image of
ours is on GitHub and fits today:

| Takes | Repositories |
| --- | --- |
| `version`, `channel` | sphinx-voice, mothership (their cells show a version) |
| `commit`, `channel` | strut, stadeum, sphinx (the daemon) |

## 2. Reading a cell

Each cell reads as `{ commit?, version?, built?, problem? }`.

**An image tag.** This package's own step asks the image's registry, over
`ctx.services.http`, in the same way stadeum's ops reads a tag
(stakwork/stadeum `ops/src/registry.ts`):

1. It finds the registry in the address. With no host, it is Docker Hub
   (`registry-1.docker.io`, and `library/` before a one-part name).
2. It asks `GET /v2/<name>/manifests/<tag>`. A `401` names where to get an
   anonymous pull token (`WWW-Authenticate: Bearer realm=…`), and the step
   asks again with it. ghcr, Docker Hub and the cloud registries all answer
   this way.
3. For a list of platforms it takes `linux/amd64`'s manifest, then that
   manifest's config.
4. From the config's labels, `org.opencontainers.image.revision` is the
   commit, `org.opencontainers.image.version` the version when there is one,
   and `created` is when it was built.

Every image of ours carries these labels: each publish workflow (strut,
stadeum, sphinx-voice, mothership, sphinx) builds with
`docker/metadata-action`. The first build reads public images only, with no
token. A private image, a tag that is not there, or an image with no
revision label each come back as a `problem` in words.

The step names no vendor. The registry is the host in the image's address,
so one that answers this API reads the same, Harbor among them
(`harbor.example.com/project/app`). Only an address with no host is
special: it is Docker Hub's. Most Harbor installs are private, so they wait
on private images (§5e).

**A branch or a release.** A new strut step, `git/remote-refs { repo,
patterns? }`, lists a remote's refs and the commit each points at, as
`git ls-remote <url> <patterns>` does: one request, no clone. It runs as
the person, as `check` runs `git/remote-head` today, with their own token
for the host.

- A branch reads `refs/heads/<branch>`.
- A release reads `refs/tags/*`, keeps the tags named as versions and takes
  the highest in version order. An annotated tag answers with its commit
  (git's `^{}` line).

It is the first of the two changes strut makes (§6). It works on any git
host, so a release needs no GitHub API. What git does not know is the
release GitHub marks Latest, or one ticked as a pre-release with no suffix.
A forge's own package could add those later.

**What is between two commits.** A second new strut step,
`git/compare { repo, pairs: [{ base, head }] }`, answers for each pair what
`head` has that `base` lacks. A `base` or a `head` is a commit, a branch of
the remote or a tag:

- `ahead`: those commits, newest first, each with its id, its subject, the
  first line of its message's body, its date and whether it is a merge. It
  follows the first parent only (`git log --first-parent base..head`), so
  a merged pull request is one entry, not one for each commit inside it.
  At most 200 come back, beside how many there are in all (`aheadCount`).
- `behindCount`: how many `base` has that `head` lacks. Asked the other way
  round, they are the list.

One call takes several pairs and fetches the repository once, because the
table asks two or more of each repository every time it is shown. A commit
the remote does not have is that pair's `problem`, not an empty answer, and
the other pairs still answer.

It fetches the remote's commits without their files
(`git fetch --filter=tree:0`) into **a cache of its own**, so a later ask
fetches only what is new. Measured on stakwork/strut (3,252 commits,
2026-12-06): 1.0 s and 2.3 MB the first time, 0.8 s after. It runs as the
person, with their token for the host, as `git/remote-refs` does, on any
git host, and it fetches every time: the fetch is what checks the person
may read the repository.

- **Never the cache `git/checkout` keeps** (`cacheFor`), which this plan
  first said. A fetch without files into that cache marks its remote as one
  to fetch the rest from later (`remote.origin.promisor`, with the filter
  as its default), so every later `git/checkout` fetch leaves the files out
  too (tested, 2026-12-06). A working copy carries no credential, so an
  agent in one could then not read older commits' files on a private
  repository.

It is the step this plan first called `git/contains`. A commit is in a cell
when the cell lacks nothing of it (`aheadCount` is 0 with the cell as
`base` and the commit as `head`), so one step answers both "is it in" and
"what is between".

**What a cell is waiting for.** A cell is compared with the cell on its
left, and the first with the head of the repository's default branch.

- What the left has that it lacks is **waiting** for it. So the first
  environment answers "merged, not there yet": nothing for an image
  published on every merge, and the unreleased pull requests for one
  published on a release (mothership, sphinx-voice).
- What it has that the left lacks is **only on** it: a fix made straight
  on prod.
- Two cells with the same commit are not compared: nothing waits.

The default branch is the one thing built in. It is not an environment and
has no column (the owner, 2026-12-06: *for us "main" is "staging"!*).

**A pull request's title.** Each commit that waits shows as one line. For a
merge it is the first line of the body when there is one: GitHub writes the
pull request's title there, under "Merge pull request #1092 from …".
Otherwise it is the subject: a squash merge's subject is the title, ending
"(#1092)". So the list reads as GitHub's "Generate release notes" does,
with no forge's API, on any git host. A line links to its commit on the
forge (`<repository>/commit/<sha>`, as a cell does). What only a forge
knows (who opened a pull request, its labels, its own page) would come from
that forge's package later.

## 3. The Code app

A workspace's card lists its repositories. Each environment the workspace
uses is a column of that list, in its order. It is always open, and it says
what it knows in words: no marks or colours to learn (the owner, of a
drawing with lines and dots, 2026-12-06: *"where does it say "latest"
tho?"*).

```
stadeum                               9 waiting for prod · 2 for staging

Repository      staging               prod
strut           :latest               :stable
                Up to date            5 waiting ⌄
mothership      :latest v0.5.3        :stable v0.5.2
                2 waiting ⌄           1 waiting ⌄
sphinx-voice    :latest 0.43          :stable 0.43
                Up to date            Up to date
strut-code      @main                 @stable
                Up to date            1 only on prod ⌄
peel            Not shipped
```

- **A cell's first line names what it reads**, as §1 writes a cell:
  `:latest` for an image's tag, `@main` for a branch, the release's tag for
  a release. Its version follows when it has one. Its whole address
  (`ghcr.io/stakwork/strut:latest`) and its commit are its tooltip. A
  heading is the environment's name alone.
- **Its second line says where it stands** (§2): *Up to date*; how many
  wait for it ("5 waiting"); how many only it has ("1 only on prod"); or
  its `problem` when it could not be read.
- **The card's top line** sums what waits, the last environment first: "9
  waiting for prod · 2 for staging", or "Everything is on prod".
- **Pressing a count opens the list** under the row:

  ```
  Waiting for prod   5 pull requests   :latest → :stable   [Copy as notes] [Promote to prod]
  #1092  github/dispatch-workflow: a job starts a GitHub workflow on …   4 h ago
  #1093  Call a Concept a Concept, not a page, in what agents read       4 h ago
  ```

  A line is a pull request's title (§2), its number when the text has one,
  and when it merged, linked to its commit. `:latest → :stable` says what
  Promote moves. **Copy as notes** copies the list as text.
- **Promote is in that list, never on the row**, so a person sees what
  goes before pressing it. It shows when the repository ships as a branch
  or has a `promote` (never on an image's first environment, whose tag
  moves each time the image is published: the owner, 2026-12-08, *"Yes,
  hide it"*), and the viewer is an admin of this server
  (`repositories` says so on a page's call, `admin` beside `may`, from
  strut's `ctx.app.admin`; the kit does not tell a page). A member sees the
  list and Copy as notes, with no button. It moves the environment to what
  the one on its left runs, with the `promote` step (§4; open question 5).
  A branch moves at once (§1, promoting a branch); for an image the button
  reads "Promoting…" beside a link to the workflow's run. Once the cell
  reads the new commit it says *Up to date*, and the list stays open as
  "Went to prod just now", the notes of what went, until it is closed.
- **Changing them is behind one link, Edit environments**, at the card's
  top right, as the drawing the owner approved has it, so the table itself
  only reads. It opens what item 2 built: **Add environment** picks one of
  the box's environments, or makes a new one with a name, a tag and a
  branch (placeholders `staging`, `latest`, `main`) and a **Pre-releases**
  box. An environment is edited for every workspace that uses it (it says
  which) and taken out of this workspace. A repository has **Ships as**:
  Image (with its address, placeholder `ghcr.io/acme/app`), Branches,
  Releases, or Not shipped, and for an image or releases, with Promote the
  workflow that promotes it (placeholder `promote.yml`), with one line
  under it: *Takes `commit` or `version`, and `channel`* (the rule, §1).
  Branches has no such field: Promote moves the branch.
- The columns appear once a workspace has an environment. Until then the
  card shows only **Add environment**.
- Anyone changes them, each as themselves, only in the Code app: the rule
  that holds for workspaces (`refusal`, steps/_code.ts). Promote alone is
  an admin's (row 16).

## 4. Jamie

- **`environments { workspace?, repository?, commit? }`** answers each
  workspace's environments and its cells, read live. Each workspace has
  its own cells, because where a cell stands depends on the cell on its
  left, and each workspace uses its own environments. Item 2 built it
  without `commit`.
  It is in `job.tools` and in the app's grants, so a job answers "what is
  in prod?"
  - With item 4 each cell also carries what waits for it (`waiting`: how
    many, and each one's commit, title and date) and how many only it has
    (`only`), through `git/compare`. So a job answers "what's waiting for
    prod?" with the pull requests of each repository, as the table lists
    them.
  - With a `commit` and the `repository` it is in, each of that
    repository's cells also says whether it has it (`has`), and the
    answer says whether its default branch has it (merged). Only that
    repository's remote is asked. So a
    job answers "is #1234 on prod?": it takes the pull request's merge
    commit from its forge (`stadeum/github/api`,
    `GET /repos/…/pulls/1234`, its `merge_commit_sha`), then asks. It says
    one of three things: it is on prod; it merged and waits on staging,
    with how many others; it has not merged.
- **A new step, `promote { repository, environment }`**, is what the
  button runs, as the admin, with their own token. What is on the left is
  the environment before it in the workspaces that hold the repository and
  use that one (the first: the head of the default branch). Where they
  disagree (a workspace that uses prod alone compares it with the default
  branch, another with staging), Promote is refused and names them, so it
  never moves to something other than what a card listed; the table stays
  each workspace's (the owner, 2026-12-08: promoting is a repository's,
  *"isnt that on a repo level?"*):
  - **A branch**: `git/move-branch` (item 7) moves the environment's
    branch to the left cell's `commit`, from the commit the environment's
    cell read (§1, promoting a branch). Refused while the cell has
    commits only it has.
  - **An image (or a release)**: the repository's `promote` workflow, with
    `github/dispatch-workflow`, given what the rule says (§1, what a
    promote workflow takes): the left cell's `version` when it shows one
    (sphinx-voice, mothership), else its `commit`, and for an image the
    environment's tag as `channel`.

  Promoting is an admin's act (row 16), and it runs two ways:
  - **From the app's button**: a page's call, refused unless it is the
    Code app's own page (not a preview, not another app), shown to an
    admin (`ctx.app.admin`), as `refusal` (steps/_code.ts) holds
    workspaces to the Code app. The click is the admin's yes; strut lets
    `github/dispatch-workflow` take it (item 6, open question 5).
  - **From Jamie**: a card, since the step sets `approver: "admin"`
    (strut's `StepDef.approver`, as `package/install` does). Only an admin
    accepts it, and a turn whose person is known not to be an admin is
    refused the card itself (`admin_required:`), so none waits on nobody.
    It is in `job.tools` and `job.approve` (strut.yaml), so Jamie's call
    is a card. A job never promotes on its own.
- **`environment` and `ships`**, item 2's two write steps, add, change and
  remove an environment and set how a repository ships. (This plan first
  put them in `workspace`; they are steps of their own, so `workspace`
  stays about repositories.) Both are job tools, so a job sets a workspace
  up when a person asks, "set up staging and prod for this workspace". It
  reads how each repository publishes (its workflows, its image's address),
  shows the person what it would set, and sets it on their yes.
- **The `Repositories` page** (the contract) gains `Environment`, its link,
  `ships` and `image`, so another package reads them without requiring this one,
  as pods reads workspaces.

"Did #1092 reach prod?" is `environments { repository, commit }`. "What's waiting for
prod?" is each cell's `waiting`.

## 5. Later, each its own change

a. **When it moved, and back.** Telling a person when a pull request
   reaches an environment, what changed on prod since a day, and putting an
   environment back to what it ran before (stories 9 and 10). Each needs a
   cell kept as it moves (open question 1). With them, environments on
   Jamie's pull request card.
b. **Promote off GitHub.** A branch promotes on any git host the box has
   a token for (`git/move-branch`). An image's `promote` runs a GitHub
   workflow, so an image whose repository is on another host shows no
   Promote. Another forge's CI would
   come from a package for that forge, as §5d's sources do, and take the
   same inputs (§1): GitLab's would start a pipeline with them as its
   variables. Code's `promote` step would pick the forge's step by the
   repository's host, as `git/pull-request` picks a forge's pull request
   step from what each package's `provides.git` names (strut's
   src/git-hosts.ts), not by a second way of its own.
c. **Where each environment runs:** the `Deployment` type, written by
   other packages (the last section).
d. **Other sources from packages.** A Fly app, a Vercel project or an AWS
   service is not a tag in a registry, so each would be a package that adds
   a kind of source: another value of `ships`. A repository could then ship
   one way to staging and another to prod, so the kind might move to each
   cell. Reuse whatever strut's source-control work settles for picking a
   package's step, rather than a second way.
e. **Private images.** A token for each registry host, kept in strut and
   given to the registry alone, as git's tokens are.
f. **Peel and sphinx-rs.** Peel ships through TestFlight and the App Store,
   and sphinx-rs ships inside Peel and the daemon. Neither publishes an
   image or tags its releases.
g. **A whole workspace at once.** One Promote for every repository with
   something waiting (story 11).

## 6. Work items, one PR each

1. **strut: `git/remote-refs { repo, patterns? }`.** Merged:
   stakwork/strut#1097. A remote's refs and the commit each points at,
   annotated tags given as their commits, with no clone, as the run's
   person (`effect: read`). Includes a test and a line in `docs/steps.md`.
2. **This package.** Merged: stakwork/strut-code#24.
   - `graph/Environment.yaml`, `ships` and `image` on
     `graph/Repository.yaml`, and `DEPLOYS_TO` on `graph/Workspace.yaml`;
   - the readers for the three kinds, and the `environments` step;
   - the `environment` and `ships` steps, and an environment no workspace
     uses deleted with the last link to it;
   - the app's section;
   - the `Repositories` page and the README;
   - tests in `package.test.ts`, with a registry served on the runner (as
     the private repository is), and a branch and release tags read
     through strut from the runner's own repository;
   - the version bump.

   It needs item 1 on strut's `main`.
3. **strut: `git/compare { repo, pairs }`.** Merged:
   stakwork/strut#1098. What one commit
   has that another lacks, as a list and a count each way, for several
   pairs on one fetch, from the remote's commits fetched without their
   files into a cache of its own, as the run's person (`effect: read`).
   Includes a test, one that `git/checkout`'s cache is left whole, and a
   line in `docs/steps.md`.
4. **This package, on item 2's pull request (stakwork/strut-code#24): what
   is waiting.** Merged, with item 2.
   - each cell's `waiting` and `only` in `environments`, and `commit` with
     each cell's `has`;
   - the table as §3 draws it: cells that name what they read, *Up to
     date* or the count, the list under a row, Copy as notes, and the
     card's top line;
   - the `Repositories` page, the README, tests and the version bump.

   It needs item 3 on strut's `main`. With it, stories 1, 2, 5 and 6 are
   answered, and story 4 with item 2's steps.
5. **This package, on item 4: Promote.** Built: stakwork/strut-code#28.
   - `promote` on `graph/Repository.yaml`, set beside `ships`, and the
     `promote` step, an admin's act (§4): `approver: "admin"`, in
     `job.tools` and `job.approve` for Jamie's card, and a page's call
     refused unless it is the Code app's own, shown to an admin;
   - `admin` on `repositories`' answer to a page's call, beside `may`;
   - Promote in the list, for an admin alone, and the list kept as the
     notes of what went;
   - a branch moved with `git/move-branch` from the commit its cell read,
     refused while the cell has commits only it has (§1, promoting a
     branch);
   - for an image, the rule for a promote workflow (§1): the inputs
     `promote` sends, the line under the field, and the forge's refusal
     shown beside the button;
   - the `Repositories` page (with the rule), the README, tests (a
     member's page call is refused, an admin's runs, the card has
     `approver: "admin"`, a branch moves from what its cell read and is
     refused with commits only it has, a cell with a version sends
     `version` and one without sends `commit`) and the version bump.

   Items 6 and 7 are on strut's `main`. With it, story 3 is answered.
6. **strut: `github/dispatch-workflow` on an admin's click** (open
   question 5). Merged: stakwork/strut#1119.
   - It runs on a page's call (`pageCall`, with an `actor`) whose viewer
     is an admin (`ctx.app.admin`), beside an accepted proposal, as
     `github/merge-pr` runs on a first-party page's. Never a preview's
     call (`isPreviewLabel`). A member's, a visitor's or a host's call
     never carries `admin`, so it stays refused.
   - Strut cannot tell a click from the page's own script, as with Merge.
     What it trusts is the app: one whose grants name the step, from a
     package an admin installed, in front of an admin.
   - Its token is read as strut's git steps read theirs (`gitTokens`, the
     run's token for github.com, which is `GITHUB_TOKEN`), not by name: a
     package's step calls it with its own fenced secrets, and the fence
     refuses any name the package did not declare (`fencedSecrets`,
     src/packages/fence.ts). Code declares none.
   - A test (an admin's page call runs, a member's and a preview's are
     refused, a package step's call reads the token), and a line in
     `docs/steps.md`.
7. **strut: `git/move-branch { repo, branch, to, from }`** (row 18, open
   question 4). Merged: stakwork/strut#1121.
   - It moves `branch` on the remote at `repo` (any git host) to the
     commit `to`, only from `from`, the commit the caller read
     (`git push --force-with-lease=refs/heads/<branch>:<from>`). A branch
     moved since is refused, not overwritten.
   - `to` is one the remote already has: it is read into `git/compare`'s
     commits-only cache, so the push sends the ref and no files. A commit
     the remote lacks is refused.
   - Never the remote's default branch, as `git/push` never pushes it.
   - As the run's person, with the run's token for the repository's host
     (`gitAuth`, as the git steps read theirs), so a package's step calls
     it past its fence. On GitHub a move across a change to the workflows
     needs that token to hold Workflows (the Stadeum App does), and
     GitHub's refusal is said plainly otherwise.
   - A person's act, as `github/dispatch-workflow` is: an accepted
     proposal or an admin's click (`adminClick`, moved to a place both
     steps share).
   - Output `{ repo, branch, from, to }`. `effect: "write"`.
   - Tests against a bare repository served on the runner, as
     `git/remote-refs`' are (it moves, a stale `from` and the default
     branch are refused, an agent's own call is refused), and a line in
     `docs/steps.md`.

Each runs in CI with no network beyond what the tests reach today.

## Open questions

1. **Live or kept.** Should the cells be read when asked (as above), or
   should `check` read them every 15 minutes and keep each one's commit and
   when it moved? Keeping them gives "moved 2 days ago" and a history, and
   needs a place for each cell.
2. **The edge's name.** Is `DEPLOYS_TO` right?
3. **Staging for packages.** Do staging boxes follow the packages at
   `@main`?
4. **Promoting a branch past a workflow change.** A workflow's own token
   cannot move a branch to a commit that changes the repository's
   workflows, which is why `scripts/promote.sh` moves canvas's and
   workers' `stable` with a person's token. Should Promote move a branch
   itself, as the person (`git/push`), instead of running its workflow?
   **Ruled (the owner, 2026-12-07): yes**, *"whoever pushes the button
   uses their own token"*, since the Stadeum GitHub App *"has both Actions
   and Workflows"*. With a step of its own, `git/move-branch` (row 18,
   item 7): `git/push` pushes a checkout to a new branch, not a ref to a
   commit the remote has.
5. **The button's yes.** `github/dispatch-workflow` runs only as a
   proposal a person accepted, and only an agent's tool call makes a
   proposal: an app's page cannot. A click is the person's act only in
   strut's own `strut/` apps (`github/merge-pr`'s Merge, `isFirstParty`),
   and Code's app is `stadeum/code`. Either strut lets an app whose grants
   name `github/dispatch-workflow` start it on the person's click, as Merge
   does (a strut change, and a ruling on what a package's app may do as
   the person), or Promote is Jamie's card alone and the list says "Ask
   Jamie to promote".
   **Proposed answer (2026-12-07), since Promote is an admin's (row 16):**
   the first, held to an admin. Strut lets a page start
   `github/dispatch-workflow` on an admin's click (item 6). That asks for a
   smaller ruling than any viewer's click would: an admin installed the
   package, and an admin is pressing the button. A member's click still
   runs nothing.
6. **A repository that differs from its environment.** An environment's
   tag and branch hold for every repository on the box (§1). So a
   repository that deploys prod from `main`, or has no staging, does not
   fit in a workspace beside the others: today it goes in a workspace of
   its own, with environments named for it (`site-prod`). That answers
   story 5 only for a workspace whose repositories all have one
   environment. Should a repository say what one environment reads for it,
   or leave one out?
7. **A commit whose checks did not pass.** Our package repositories'
   `promote.yml` refused a commit unless its `checks.yml` had passed.
   Moving the branch itself (row 18) drops that guard: checks are a
   forge's, not git's. Should the list show the commit's checks (a forge's
   own step, as `github/pr-status` reads a pull request's), or is pressing
   Promote after seeing the list enough?
   **Ruled (the owner, 2026-12-07): the list is enough** (*"Yes, list is
   enough"*). Promote reads no checks, on any forge.

## Later: deployments, where an environment runs

**The owner's direction (2026-12-06), not in the first build:** *"Deployment
node type written by other packages. So our own 'stadeum-fleet' would be a
private package that we run just for ourselves to see them in the app."*

It answers stories 7 and 8: "is it live on this server?", on another
Stadeum, on Vercel, AWS or Fly, and which boxes have not picked up the last
promote. A cell says what an environment's tag or branch points at, not
what a box runs: a box takes a promote in its own upkeep window. A running
strut does not say which commit it is either (`GET /health` reports none),
so "this server" needs the box's own report.

An environment is what should run. A **deployment** is a place that does:
one Stadeum box, one Vercel deployment, one AWS service in one region. It
follows one environment and runs some version, which can be behind while
it catches up.

- On Vercel each environment has one deployment and the switch is
  instant, so the two look like one thing. Our prod is one environment
  with many deployments: every box on `stable`, each catching up in its
  own upkeep window. An AWS service rolled out region by region has the
  same shape.
- **A group is an environment.** Boxes that should take changes before
  the rest follow a tag of their own (`early`): an environment between
  staging and prod, with no idea of a group beside it.
- **A `Deployment` type, written by other packages.** A package that knows
  where things run writes one `Deployment` for each place: linked to the
  environment it follows, with what it runs and when it was last seen.
  Code declares the type and its contract on the `Repositories` page, reads
  the nodes by type, and shows them under each environment ("41 boxes · 3
  still on 7c1d…"). It names no package: a fleet package, an AWS package
  and a Vercel package each fill it.
- **Ours: a private `stadeum-fleet` package**, installed only on our own
  box. The fleet knows which boxes exist, and each box's ops already
  reports its images' commits to its own stadeum-ui, but nothing brings
  the two together yet. The package would, and would write a `Deployment`
  for each box, so we see them in the Code app.

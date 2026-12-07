# Environments: what each one runs

> **Status (2026-12-06): proposed, nothing built.** The rulings are the
> owner's, dated; the rest is proposed. Read against stakwork/strut-code
> `main` @70cef26 and stakwork/strut `main` @9603d68. This file sits at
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

## Decided

| # | Question | Answer | Status |
| --- | --- | --- | --- |
| 1 | Where it lives | **In this package**, beside workspaces and repositories, so a person tracks them in one place. Strut gains no seam for it | owner (2026-12-06: *"you want to track ones in one cohesive place right?"*) |
| 2 | How it is stored | **A graph type, `Environment`** | owner (2026-12-06: *"This is a core thing that a software engineer deals with (repos, workspaces, environments)"*) |
| 3 | What an environment is | **A name pointing at a version of each repository**: the image tag it runs, and the branch it runs for a repository that ships as a branch (§1) | proposed |
| 4 | Choosing the source | **Per repository, the kind of source**: an image, its branches, or not shipped. The registry is in the image's address, as a forge is in a repository's (§1) | proposed: the owner asked for *"select your image source? (ghcr, dockerhub, etc)"* |
| 5 | Reading an image tag | **This package's own step**, over the registry's API, which is the same on every registry. No GitHub API (§2) | proposed |
| 6 | Reading a branch | **Strut's `git/remote-head`**, given the branch (§2) | proposed: a small strut change |
| 7 | Read live or kept | **Read live**, when the app shows the table and when Jamie asks (open question 1) | proposed |
| 8 | Promote | **Unchanged for now**: `scripts/promote.sh`, or Jamie's card for `github/dispatch-workflow` (stakwork/strut#1092). A Promote in the table comes later (§5) | proposed |

## 1. Environment, and how a repository ships

**An environment** is one of a workspace's, linked by
`Workspace -[DEPLOYS_TO]-> Environment`:

| Field | Holds |
| --- | --- |
| `name` | The person's word for it: `staging`, `prod`. Unique within its workspace |
| `tag` | The image tag it runs: `latest`, `stable` |
| `branch` | The branch it runs, for a repository that ships as a branch: `main`, `stable` |
| `order` | Its column, left to right: the one closest to the code first |

It is keyed by its workspace's `ref_id` and its name, so a workspace's
rename keeps it. Deleting a workspace deletes its environments.

**A repository's `ships`** is a new field on `Repository`, saying where its
builds go:

- an image's address with no tag: `ghcr.io/stakwork/strut`,
  `sphinxlightning/sphinx-voice`;
- `branch`, when an environment runs one of its branches (a strut package,
  which boxes follow at `@stable`);
- absent: not shipped (sphinx-rs, Peel). Its row says so.

How a repository ships is a fact about the repository, so it sits on the
`Repository`, not on each environment. A **cell** (one repository in one
environment) is then:

- `<ships>:<tag>` for an image, such as `ghcr.io/stakwork/strut:stable`;
- `<url>@<branch>` for one that ships as a branch, such as `strut-code@stable`.

Nobody types a cell. Our whole setup is two environments and a `ships`
on nine repositories:

| Repository | `ships` | staging | prod |
| --- | --- | --- | --- |
| strut | `ghcr.io/stakwork/strut` | `:latest` | `:stable` |
| stadeum | `ghcr.io/stakwork/stadeum-ui` | `:latest` | `:stable` |
| sphinx-voice | `sphinxlightning/sphinx-voice` | `:latest` | `:stable` |
| mothership | `ghcr.io/stakwork/mothership` | `:latest` | `:stable` |
| sphinx (the daemon) | `ghcr.io/stakwork/sphinx-daemon` | `:latest` | `:stable` |
| strut-code, strut-github, strut-canvas, strut-workers, strut-pods | `branch` | `@main` | `@stable` |
| sphinx-rs, Peel | (none) | | |

- staging is `{ tag: latest, branch: main }`, and prod is `{ tag: stable,
  branch: stable }`.
- A repository with more than one image is tracked by one of them: strut by
  `strut` (strut-browser follows it), stadeum by `stadeum-ui` (ops is built
  from the same commit).
- sphinx-voice's and mothership's `latest` is their newest release, not
  their main: they publish on a release.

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

**A branch.** Strut's `git/remote-head`, run as the person, as `check`
already runs it, with their own token for the host. Today it asks only for
`HEAD`. It takes an optional `ref` (one `git ls-remote <url>
refs/heads/<ref>`), the one change strut makes (§6).

**What a cell says beside its neighbour.** Two cells in a row with the
same commit read as the same. How far apart two different ones are needs
git's history (§5a).

## 3. The Code app

Each workspace's card gets an **Environments** section: its repositories
down, its environments across.

```
Environments                      staging          prod
strut                             9603d68 · 2h     a8120e5 · 2d
stadeum                           f4da092 · 3h     same
sphinx-voice                      0.43 · 1d        0.42 · 9d
strut-code                        70cef26          0fe792f
peel                              Not shipped
                                                   [Add environment]
```

- A cell shows the version, or else the short commit, linked to the
  commit on its forge, and how long ago it was built. It shows *same* when
  it matches the cell to its left, and its `problem` when it could not be
  read.
- **Add environment** asks for a name, a tag and a branch (placeholders
  `staging`, `latest`, `main`). An environment's menu edits and removes it.
- A repository's row has **Ships as**: Image (with its address,
  placeholder `ghcr.io/acme/app`), Branches, or Not shipped.
- The section appears once a workspace has an environment. Until then the
  card shows only **Add environment**.
- Anyone changes them, each as themselves, only in the Code app: the rule
  that holds for workspaces (`refusal`, steps/_code.ts).

## 4. Jamie

- **A new step, `environments { workspace? }`**, answers each workspace's
  environments and every cell, read live. It is in `job.tools` and in the
  app's grants, so a job answers "what is in prod?" and "is staging ahead
  of prod for strut?"
- **`workspace`** also adds, changes and removes an environment and sets a
  repository's `ships`, so a job sets them up when a person asks.
- **The `Repositories` page** (the contract) gains `Environment`, its link
  and `ships`, so another package reads them without requiring this one,
  as pods reads workspaces.

"Did #1092 reach prod?" needs §5a.

## 5. Later, each its own change

a. **How far apart, and which pull requests.** Whether one commit is in
   another, and the commits between them, for any git host. This is a
   question for strut's source-control work (the thread around
   stakwork/strut#1092). With it: "5 commits behind", the pull requests
   waiting between two environments, Jamie's answer to "did #1092 ship",
   and environments on Jamie's pull request card.
b. **Promote from the table.** A row's Promote moves the environment on
   its right to what the one on its left runs, with that repository's own
   promote. For us that is a GitHub workflow given the commit, which is
   `github/dispatch-workflow`, a person's act on a card. A package moves
   its `stable` branch. Until then, `scripts/promote.sh`.
c. **Where each environment runs:** the `Deployment` type, written by
   other packages (the last section).
d. **Other sources from packages.** A Fly app, a Vercel project or an AWS
   service is not a tag in a registry, so each would be a package that adds
   a kind of source, chosen per cell. Reuse whatever strut's source-control
   work settles for picking a package's step, rather than a second way.
e. **Private images.** A token for each registry host, kept in strut and
   given to the registry alone, as git's tokens are.
f. **Peel and sphinx-rs.** Peel ships through TestFlight and the App Store,
   and sphinx-rs ships inside Peel and the daemon. Neither has a tag.

## 6. Work items, one PR each

1. **strut: `git/remote-head { ref? }`.** Reads one branch's head instead
   of `HEAD`'s. Includes a test and a line in `docs/steps.md`.
2. **This package:**
   - `graph/Environment.yaml`, `ships` on `graph/Repository.yaml` and
     `DEPLOYS_TO` on `graph/Workspace.yaml`;
   - the image reader and the `environments` step;
   - environments and `ships` in `workspace`, with deletion alongside a
     workspace;
   - the app's section;
   - the `Repositories` page and the README;
   - tests in `package.test.ts`, with a registry served on the runner (as
     the private repository is) and a branch read through strut;
   - the version bump.

   It needs item 1 on strut's `main`.

Both run in CI with no network beyond what `package.test.ts` reaches today.

## Open questions

1. **Live or kept.** Should the cells be read when asked (as above), or
   should `check` read them every 15 minutes and keep each one's commit and
   when it moved? Keeping them gives "moved 2 days ago" and a history, and
   needs a place for each cell.
2. **The key.** Is an environment keyed by its workspace and its name
   right, or is a name like `prod` one environment across every workspace?
3. **The edge's name.** Is `DEPLOYS_TO` right?
4. **Staging for packages.** Do staging boxes follow the packages at
   `@main`?

## Later: deployments, where an environment runs

**The owner's direction (2026-12-06), not in the first build:** *"Deployment
node type written by other packages. So our own 'stadeum-fleet' would be a
private package that we run just for ourselves to see them in the app."*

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

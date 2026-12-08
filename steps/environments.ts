import { z, defineStep } from "strut";
import { address, asCtx, readList, SHIPS } from "./_code.js";
import { compareCells, environmentsView, LISTED, MOST_LISTED, readCells } from "./_environments.js";

const between = z.object({
  count: z.number().describe("How many in all"),
  changes: z
    .array(
      z.object({
        commit: z.string(),
        title: z.string().describe("Its pull request's title: a merge's first line of body, else the commit's subject"),
        number: z.number().optional().describe("The pull request's number, when the text gives one"),
        date: z.string().describe("When it was committed, ISO 8601: for a merge, when it merged"),
      }),
    )
    .describe("The newest first, at most `limit`"),
});

const cell = z.object({
  repository: z.string(),
  environment: z.string(),
  address: z.string().optional().describe("What was read: an image at a tag (ghcr.io/acme/app:stable), a branch (<url>@stable), or a repository's releases (<url>)"),
  commit: z.string().optional().describe("The full commit it runs"),
  version: z.string().optional().describe("Its version, when it has one: an image's version label, or the release's tag"),
  release: z.string().optional().describe("The release's tag, for a repository that ships by releases"),
  built: z.string().optional().describe("When its image was built, ISO 8601"),
  waiting: between.optional().describe("What the cell on its left has that it lacks: for the first environment, the head of the repository's default branch"),
  only: between.optional().describe("What it has that the cell on its left lacks, such as a fix made straight on it"),
  has: z.boolean().optional().describe("With `commit`: whether it has that commit"),
  problem: z.string().optional().describe("Why it could not be read, or compared with the cell on its left"),
});

export default defineStep({
  type: "stadeum/code/environments",
  description:
    "What each environment runs (staging, prod, or whatever names the box uses), for each repository of a workspace, and what waits for it, read live. " +
    "An environment is one of the box's: the image `tag` it runs, the `branch` it runs, and whether it takes pre-releases (`prerelease`); each workspace uses some, in their order. " +
    "A repository `ships` as an `image` (its `image` address, read at the environment's tag from the image's registry), as a `branch` (the environment's branch), or by `release` (its newest version tag, or newest pre-release where the environment takes them); one that ships no way has no cells. " +
    "Each workspace's `cells`: the `repository`, the `environment`, the `address` read, the `commit` it runs, its `version`, when it was `built`, or a `problem`; " +
    "and against the cell on its left in that workspace (the first: the head of the repository's default branch), `waiting`, what the left has that it lacks (the pull requests waiting for it), and `only`, what it has that the left lacks. Both 0: up to date. " +
    "Each lists at most `limit` changes, newest first, by their pull request's title and number, with `count` how many in all. " +
    "\"Is #1234 on prod?\": give the pull request's merge commit as `commit` and its `repository`; each of its cells says whether it `has` it, and `commit.has` whether its default branch has it (merged). " +
    "Change environments with stadeum_code_environment, and how a repository ships with stadeum_code_ships. Promote one with stadeum_code_promote.",
  effect: "read",
  input: z.object({
    workspace: z.string().optional().describe("Only this workspace's (default every workspace that uses an environment)"),
    repository: z.string().optional().describe("Only this repository's cells, by its https address"),
    commit: z.string().optional().describe("With `repository`: a commit of it, such as a pull request's merge commit; each cell says whether it has it"),
    limit: z.number().int().min(1).max(MOST_LISTED).optional().describe(`The most changes a cell lists (default ${LISTED})`),
  }),
  output: z.object({
    environments: z.array(
      z.object({
        name: z.string(),
        tag: z.string().optional(),
        branch: z.string().optional(),
        prerelease: z.boolean().optional(),
        order: z.number().optional(),
        workspaces: z.array(z.string()),
      }),
    ),
    workspaces: z.array(
      z.object({
        name: z.string(),
        environments: z.array(z.string()),
        repositories: z.array(
          z.object({
            url: z.string(),
            name: z.string(),
            branch: z.string().optional().describe("Its default branch"),
            ships: z.enum(SHIPS).optional(),
            image: z.string().optional(),
            promote: z.string().optional().describe("What its CI runs to promote it, for an image or releases"),
          }),
        ),
        cells: z.array(cell),
      }),
    ),
    commit: z
      .object({ repository: z.string(), commit: z.string(), branch: z.string().optional(), has: z.boolean().optional().describe("Whether the head of its default branch has it"), problem: z.string().optional() })
      .optional(),
    problem: z.string().optional().describe("Why no cell says what waits for it"),
  }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    const commit = cfg.commit?.trim().toLowerCase();
    if (commit !== undefined && !/^[0-9a-f]{7,64}$/.test(commit)) throw new Error(`"${cfg.commit}" is not a commit: give its hex id`);
    if (commit !== undefined && cfg.repository === undefined) throw new Error("say which repository the commit is in (`repository`): only its remote is asked");
    const repository = cfg.repository === undefined ? undefined : address(cfg.repository).url;
    const list = await readList(c);
    if (repository !== undefined && !list.repositories.some((r) => r.url === repository)) throw new Error(`${repository} is not one of the box's repositories`);
    const wanted = cfg.workspace?.trim().toLowerCase();
    let spaces = wanted === undefined ? list.workspaces.filter((w) => w.environments.length) : list.workspaces.filter((w) => w.name === wanted);
    if (wanted !== undefined && !spaces.length) throw new Error(`there is no workspace ${wanted}`);
    if (repository !== undefined) spaces = spaces.filter((w) => w.repositories.includes(repository));
    const repoOf = new Map(list.repositories.map((r) => [r.url, r]));
    const read = await readCells(c, list, spaces, repository);
    const compared = await compareCells(c, list, spaces, read, { repository, commit, limit: cfg.limit });
    return {
      environments: environmentsView(list),
      workspaces: spaces.map((w, i) => ({
        name: w.name,
        environments: w.environments,
        repositories: w.repositories.map((url) => {
          const r = repoOf.get(url);
          return { url, name: r?.name ?? url, ...(r?.branch ? { branch: r.branch } : {}), ...(r?.ships ? { ships: r.ships } : {}), ...(r?.image ? { image: r.image } : {}), ...(r?.promote ? { promote: r.promote } : {}) };
        }),
        cells: compared.workspaces[i]!.cells,
      })),
      ...(compared.commit ? { commit: compared.commit } : {}),
      ...(compared.problem ? { problem: compared.problem } : {}),
    };
  },
});

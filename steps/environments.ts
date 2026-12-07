import { z, defineStep } from "strut";
import { asCtx, readList, SHIPS } from "./_code.js";
import { environmentsView, readCells } from "./_environments.js";

const cell = z.object({
  repository: z.string(),
  environment: z.string(),
  address: z.string().optional().describe("What was read: an image at a tag (ghcr.io/acme/app:stable), a branch (<url>@stable), or a repository's releases (<url>)"),
  commit: z.string().optional().describe("The full commit it runs"),
  version: z.string().optional().describe("Its version, when it has one: an image's version label, or the release's tag"),
  release: z.string().optional().describe("The release's tag, for a repository that ships by releases"),
  built: z.string().optional().describe("When its image was built, ISO 8601"),
  problem: z.string().optional().describe("Why it could not be read"),
});

export default defineStep({
  type: "stadeum/code/environments",
  description:
    "What each environment runs (staging, prod, or whatever names the box uses), for each repository of a workspace, read live. " +
    "An environment is one of the box's: the image `tag` it runs, the `branch` it runs, and whether it takes pre-releases (`prerelease`); each workspace uses some. " +
    "A repository `ships` as an `image` (its `image` address, read at the environment's tag from the image's registry), as a `branch` (the environment's branch), or by `release` (its newest version tag, or newest pre-release where the environment takes them); one that ships no way has no cells. " +
    "Each cell: the `repository`, the `environment`, the `address` read, the `commit` it runs, its `version`, when it was `built`, or a `problem`. " +
    "Two environments run the same thing when their commits are equal. Change environments with stadeum_code_environment, and how a repository ships with stadeum_code_ships.",
  effect: "read",
  input: z.object({
    workspace: z.string().optional().describe("Only this workspace's (default every workspace that uses an environment)"),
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
        repositories: z.array(z.object({ url: z.string(), name: z.string(), ships: z.enum(SHIPS).optional(), image: z.string().optional() })),
      }),
    ),
    cells: z.array(cell),
  }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    const list = await readList(c);
    const wanted = cfg.workspace?.trim().toLowerCase();
    const spaces = wanted === undefined ? list.workspaces.filter((w) => w.environments.length) : list.workspaces.filter((w) => w.name === wanted);
    if (wanted !== undefined && !spaces.length) throw new Error(`there is no workspace ${wanted}`);
    const repoOf = new Map(list.repositories.map((r) => [r.url, r]));
    return {
      environments: environmentsView(list),
      workspaces: spaces.map((w) => ({
        name: w.name,
        environments: w.environments,
        repositories: w.repositories.map((url) => {
          const r = repoOf.get(url);
          return { url, name: r?.name ?? url, ...(r?.ships ? { ships: r.ships } : {}), ...(r?.image ? { image: r.image } : {}) };
        }),
      })),
      cells: await readCells(c, list, spaces),
    };
  },
});

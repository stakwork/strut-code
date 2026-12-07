import { z, defineStep } from "strut";
import { asCtx, requireMaker } from "./_code.js";
import { changeEnvironment } from "./_environments.js";

export default defineStep({
  type: "stadeum/code/environment",
  description:
    "Add an environment to a workspace, change one, or take one out of a workspace, as the person this run is. " +
    "An environment is one of the box's, by `name` (staging, prod): its image `tag`, its `branch`, and whether it takes pre-releases (`prerelease`) hold for every workspace that uses it. " +
    "With a `workspace` it is added to it, made when the box has none of that name; without one, the named environment changes everywhere. A field given as an empty string is cleared. " +
    "`remove` with a `workspace` takes it out of that workspace; one no workspace uses any more is deleted. " +
    "Answers the `environment`, whether it was `created`, the `workspaces` that use it, and `deleted` when it went.",
  effect: "write",
  input: z.object({
    name: z.string().describe("The environment's name: lowercase letters, digits, '.', '_' and '-', such as prod"),
    workspace: z.string().optional().describe("The workspace it is added to, or taken out of"),
    tag: z.string().optional().describe("The image tag it runs, such as stable"),
    branch: z.string().optional().describe("The branch it runs, for a repository that ships as a branch, such as main"),
    prerelease: z.boolean().optional().describe("It runs a repository's newest pre-release, for one that ships by releases"),
    order: z.number().int().min(0).max(1000).optional().describe("Its column, left to right: the one closest to the code first"),
    remove: z.boolean().optional().describe("Take it out of the workspace"),
  }),
  output: z.object({
    environment: z.string(),
    created: z.boolean(),
    workspaces: z.array(z.string()),
    deleted: z.boolean().optional(),
  }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    requireMaker(c);
    return changeEnvironment(c, cfg);
  },
});

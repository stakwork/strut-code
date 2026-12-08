import { z, defineStep } from "strut";
import { asCtx, promoteRefusal } from "./_code.js";
import { promoteEnvironment, type Promoted } from "./_environments.js";

/** The last part of an address: a repository's name on its card. */
const nameOf = (url: string) => url.replace(/\/+$/, "").split("/").pop()?.replace(/\.git$/i, "") || url;

export default defineStep({
  type: "stadeum/code/promote",
  description:
    "Promote one repository in one environment of a workspace to what the environment on its left runs there (the first: the head of its default branch). " +
    "One that ships as a branch has the environment's branch moved with git, as the person, from the commit it was read at, and is refused while the environment has commits only it has. " +
    "One that ships as an image or by releases runs its promote workflow on its default branch, given `version` when the left shows one, else `commit`, and for an image `channel`, the environment's tag. " +
    "An admin's act: the Code app's Promote, or a card only an admin of this server accepts. Read what waits first (stadeum_code_environments) and say it. " +
    "Answers the commit it ran (`from`) and the one it goes to (`to`); the `branch` moved, or the `workflow` started and its run's `url`.",
  effect: "write",
  approver: "admin",
  input: z.object({
    workspace: z.string().describe("The workspace, whose environments say which is on the left"),
    repository: z.string().describe("The repository's https address, one of the workspace's"),
    environment: z.string().describe("The environment to promote, such as prod"),
  }),
  output: z.object({
    repository: z.string(),
    workspace: z.string(),
    environment: z.string(),
    from: z.string().describe("The commit it ran"),
    to: z.string().describe("The commit it goes to: what the environment on its left runs"),
    version: z.string().optional().describe("The version sent in place of the commit"),
    branch: z.string().optional().describe("The branch moved, for a repository that ships as a branch"),
    workflow: z.string().optional().describe("The promote workflow started, for an image or releases"),
    url: z.string().optional().describe("The workflow run's page"),
    runId: z.number().optional(),
  }),
  async describe(cfg) {
    return { title: `Promote ${nameOf(cfg.repository)} to ${cfg.environment}` };
  },
  outcome(out: Promoted) {
    const name = nameOf(out.repository);
    return out.branch ? `Moved ${name}'s ${out.branch} to ${out.to.slice(0, 7)}` : `Started ${out.workflow} for ${name}${out.url ? `: [the run](${out.url})` : ""}`;
  },
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    const why = promoteRefusal(c);
    if (why) throw new Error(why);
    return promoteEnvironment(c, cfg);
  },
});

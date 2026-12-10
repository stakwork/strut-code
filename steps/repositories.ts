import { z, defineStep } from "strut";
import { asCtx, mayChange, promoteRefusal, reach, readList, SHIPS, suggestion, view } from "./_code.js";

export default defineStep({
  type: "stadeum/code/repositories",
  description:
    "The box's workspaces and their repositories, and what each forge's token reaches as you. " +
    "Each workspace: its `name` (what a pod is claimed for), its `repositories`' urls, its `page` once it has been baked: " +
    "the Concept `<name> workspace`, a diagram of its systems and how they connect, the system in words and how to run it; " +
    "its `note`, what the person who set it up wrote for its setup; its `folder` when it is set up on this computer, where its repositories and their stack are; " +
    "and the `environments` it uses (what each runs: stadeum_code_environments). " +
    "Each repository the box holds: its https `url`, `name`, default `branch`, the `head` commit last seen on it, when it was `checked`, the commit last `ingested`, " +
    "a `problem` when its last check failed, how it `ships` to an environment (its `image`, and the workflow that `promote`s it), and the `workspaces` it is in. " +
    "`reachable`: every repository the forges' tokens reach as you (strut's git/repositories), whether or not the box holds it, each with its `url`, `name`, " +
    "whether it is `private`, when it was `pushed` and its `description`; `hosts` says which forges were asked, and why one reached nothing. " +
    "While the box has no workspace, `suggested` is the default one from what you reach, written only when a person presses Set up in the Code app. " +
    "Clone a repository by its `url`; work on its default `branch`. Make a workspace, or add to one, with stadeum_code_workspace.",
  effect: "read",
  input: z.object({
    reachable: z.boolean().optional().describe("Also list what the forges reach (default true). False reads only the box's own"),
  }),
  output: z.object({
    repositories: z.array(
      z.object({
        url: z.string(),
        name: z.string(),
        branch: z.string().optional(),
        head: z.string().optional(),
        checked: z.string().optional(),
        ingested: z.string().optional(),
        problem: z.string().optional(),
        ships: z.enum(SHIPS).optional().describe("How it ships to an environment: image, branch or release"),
        image: z.string().optional().describe("Its image's address with no tag, when it ships as an image"),
        promote: z.string().optional().describe("What its CI runs to promote it, for an image or releases: on GitHub a workflow's file name"),
        workspaces: z.array(z.string()),
      }),
    ),
    workspaces: z.array(
      z.object({
        ref_id: z.string().describe("The workspace's node: what a chat about it is about"),
        name: z.string(),
        repositories: z.array(z.string()),
        note: z.string().optional().describe("What the person who set it up wrote in Set up's Additional information"),
        folder: z.string().optional().describe("Where it is set up on this computer, when it is: the folder its repositories and their stack are in"),
        page: z.object({ name: z.string(), ref_id: z.string() }).optional().describe("Its page, the Concept `<name> workspace`: absent until the workspace is baked."),
        environments: z.array(z.string()).optional().describe("The environments it uses, by name, in their order: what each runs is stadeum_code_environments'"),
      }),
    ),
    reachable: z
      .array(
        z.object({
          url: z.string(),
          name: z.string(),
          private: z.boolean().optional(),
          pushed: z.string().optional(),
          description: z.string().optional(),
          picked: z.boolean().optional(),
        }),
      )
      .optional(),
    hosts: z.array(z.object({ host: z.string(), problem: z.string().optional() })).optional(),
    reach_problem: z.string().optional().describe("Why nothing could be asked of the forges"),
    suggested: z
      .object({ name: z.string(), repositories: z.array(z.string()) })
      .optional()
      .describe("While the box has no workspace: the default one, suggested, from what the forges reach. Nothing is written until a person presses Set up"),
    may: z.boolean().optional().describe("On a page's call: whether this viewer may make and change workspaces here."),
    admin: z.boolean().optional().describe("On a page's call: whether this viewer is an admin here, who may promote an environment."),
  }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    const [list, reached] = await Promise.all([readList(c), cfg.reachable === false ? undefined : reach(c)]);
    return {
      ...view(list),
      ...(reached ? { reachable: reached.repositories, hosts: reached.hosts, ...(reached.problem ? { reach_problem: reached.problem } : {}) } : {}),
      ...(reached && suggestion(list, reached) ? { suggested: suggestion(list, reached) } : {}),
      ...(c.app ? { may: mayChange(c), admin: promoteRefusal(c) === undefined } : {}),
    };
  },
});

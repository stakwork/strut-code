import { z, defineStep } from "strut";
import { asCtx, changeWorkspace, FOLDER_MOST, MOST, NOTE_MOST, requireMaker } from "./_code.js";

const url = z.string().describe("A repository's https address, such as https://github.com/acme/app");

export default defineStep({
  type: "stadeum/code/workspace",
  description:
    "Make a workspace, or put repositories in one or take them out, as the person this run is. A workspace is a set of the box's repositories worked on together: " +
    "what a pod is claimed for and set up for. Give its `name` and the `repositories` to put in, by https address: any from `stadeum_code_repositories` " +
    "(its workspaces' repositories, or what the forges `reachable` lists), or any address, public or private. Each is asked for at its remote as you, " +
    "so only one your own account reads goes in, and a refusal changes nothing. With no workspace of that name it is made; with one it gains them. " +
    "`remove` takes repositories out; one in no workspace after leaves the box. A workspace keeps one repository at least. " +
    "Making one may start its setup (the package that runs workspaces does that, as you); `note` goes on it as it is made, for that setup to read. " +
    "`folder` is where it is set up on the computer this server runs on, when that is a person's own: a folder that lasts, its repositories side by side in it. " +
    'Give it once the folder is there, with or without other changes; "" takes it off. ' +
    "Answers its `repositories`, which were `added` and `removed`, which are `new` to the box, which `left` it, and its `folder` when it has one.",
  effect: "write",
  input: z.object({
    name: z.string().describe("The workspace's name: lowercase letters, digits, '.', '_' and '-', such as hive"),
    repositories: z.array(url).max(MOST).optional().describe("Repositories to put in it. Making a workspace needs one at least"),
    remove: z.array(url).optional().describe("Repositories to take out of it"),
    create: z.boolean().optional().describe("Only make it: refuse when a workspace has this name already"),
    note: z
      .string()
      .optional()
      .describe(`Only when making it: what the person knows that its setup should, in their words (the Code app's "Additional information"), at most ${NOTE_MOST} characters`),
    folder: z
      .string()
      .max(FOLDER_MOST)
      .optional()
      .describe('Where it is set up on this computer: an absolute path, such as /Users/ada/stacks/app. "" takes it off'),
  }),
  output: z.object({
    workspace: z.string(),
    created: z.boolean(),
    repositories: z.array(z.string()),
    added: z.array(z.string()),
    removed: z.array(z.string()),
    new: z.array(z.string()).describe("Repositories that were not the box's before"),
    left: z.array(z.string()).describe("Repositories that left the box: they are in no workspace now"),
    folder: z.string().optional().describe("Where it is set up on this computer, when it is"),
  }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    requireMaker(c);
    const { skipped: _none, ...out } = await changeWorkspace(c, {
      name: cfg.name,
      repositories: cfg.repositories ?? [],
      remove: cfg.remove ?? [],
      create: cfg.create === true,
      note: cfg.note,
      folder: cfg.folder,
    });
    return out;
  },
});

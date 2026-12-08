import { z, defineStep } from "strut";
import { asCtx, requireMaker, SHIPS } from "./_code.js";
import { setShips } from "./_environments.js";

export default defineStep({
  type: "stadeum/code/ships",
  description:
    "Say how one of the box's repositories ships to an environment, as the person this run is: as an `image` published to a registry (give its `image` address with no tag, such as ghcr.io/acme/app), " +
    "as a `branch` (an environment runs one of its branches), by `release` (an environment runs its newest version tag), or `none`. " +
    "For an image or releases, `promote` names what its CI runs to promote it: on GitHub a workflow's file name with a workflow_dispatch trigger that takes `commit` or `version`, and `channel` (an image's tag), any other input having a default. " +
    "Read the workflow's inputs before you set it, and set it only on one that fits. A branch needs none: Promote moves it. Answers its `url`, `ships`, `image` and `promote`.",
  effect: "write",
  input: z.object({
    repository: z.string().describe("The repository's https address, one of the box's"),
    ships: z.enum(["image", "branch", "release", "none"]).describe("How it ships, or none"),
    image: z.string().optional().describe("With ships: image, the image's address with no tag, such as ghcr.io/acme/app or acme/app on Docker Hub"),
    promote: z.string().optional().describe("With ships: image or release, what its CI runs to promote it, such as promote.yml; absent keeps it, an empty string clears it"),
  }),
  output: z.object({ url: z.string(), ships: z.enum(SHIPS).optional(), image: z.string().optional(), promote: z.string().optional() }),
  async run(cfg, ctx) {
    const c = asCtx(ctx);
    requireMaker(c);
    return setShips(c, cfg.repository, cfg.ships, cfg.image, cfg.promote);
  },
});

/**
 * A repository's code index: stadeum/code-graph's, when the box has it. A
 * Concept of the repository's own, written by a model from its docs
 * (stadeum/code-graph 0.7.0), the index of its code (its files, functions
 * and what calls what) and its descriptions, written by a model and so
 * paid for, are each off until a person turns them on (stadeum/code-graph
 * 0.4.0). The repository dialog shows each as a switch, with where it
 * stands: its Concept first, as a code-graph from before 0.7.0 has none.
 *
 * code-graph is another package: the app grants its two steps by a glob
 * that names each alone (app.yaml), since an install refuses a grant by
 * full type of a step the box lacks. On a box without it strut refuses the
 * call, and the dialog shows no section.
 *
 * Plain functions, so the package's test reads them as the page does.
 */
import type { Run } from "./chat";

/** code-graph's read of each repository's index, and its change of one. */
export const INDEXES = "stadeum/code-graph/indexes";
export const INDEX_SETTINGS = "stadeum/code-graph/settings";

/** One repository's index as code-graph answers it. */
export interface IndexStatus {
  url: string;
  /** It has a Concept of its own, `owner/repo`. Absent from a code-graph from before 0.7.0, which has no such switch. */
  document?: boolean;
  /** Its code is indexed, and described as it changes. */
  index: boolean;
  describe: boolean;
  /** The commit its Concept's files were read at, its Concept's name once written, and whether someone edited it since. */
  documented?: string;
  concept?: string;
  edited?: true;
  /** The commit the index is of, and how many nodes it holds. */
  commit?: string;
  nodes?: number;
  /** The commit a pass failed on, and why. */
  failed?: string;
  problem?: string;
  /** The commit its descriptions are of. */
  described?: string;
  /** What describing it all would cost, and what its descriptions have cost, in dollars. */
  estimate?: number;
  spent?: number;
}

/** What a look found: the repository's index (and why the box indexes nothing), or a box without code-graph. */
export type IndexRead = { status: IndexStatus; problem?: string } | { unsupported: string };

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** code-graph's answer for one repository, read as far as it says what this page shows. */
export function statusOf(url: string, raw: unknown): IndexStatus {
  const r = (raw ?? {}) as Record<string, unknown>;
  const fields = {
    document: typeof r["document"] === "boolean" ? r["document"] : undefined,
    documented: str(r["documented"]),
    concept: str(r["concept"]),
    edited: r["edited"] === true ? (true as const) : undefined,
    commit: str(r["commit"]),
    nodes: num(r["nodes"]),
    failed: str(r["failed"]),
    problem: str(r["problem"]),
    described: str(r["described"]),
    estimate: num(r["estimate"]),
    spent: num(r["spent"]),
  };
  return { url, index: r["index"] === true, describe: r["describe"] === true, ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) };
}

/** One repository's index. A box without code-graph refuses the call: then nothing is shown. */
export async function readIndex(run: Run, url: string): Promise<IndexRead> {
  let out: unknown;
  try {
    out = await run(INDEXES, { repositories: [url] });
  } catch (e) {
    return { unsupported: e instanceof Error ? e.message : String(e) };
  }
  const o = (out ?? {}) as { repositories?: unknown; problem?: unknown };
  if (!Array.isArray(o.repositories)) return { unsupported: "code-graph answered no repositories" };
  const raw = o.repositories.find((r) => (r as { url?: unknown } | null)?.url === url);
  if (!raw) return { unsupported: `code-graph does not know ${url}` };
  const problem = str(o.problem);
  return { status: statusOf(url, raw), ...(problem ? { problem } : {}) };
}

/** Turn a repository's Concept, its index or its descriptions on or off: what it is now. Throws what code-graph refused. */
export async function changeIndex(run: Run, url: string, set: { document?: boolean; index?: boolean; describe?: boolean }): Promise<IndexStatus> {
  return statusOf(url, await run(INDEX_SETTINGS, { repository: url, ...set }));
}

const short = (commit: string) => commit.slice(0, 7);

/** Dollars as a person reads them: cents under $10, whole dollars over. */
export const dollars = (n: number) => (n < 0.01 ? "under $0.01" : n < 10 ? `$${n.toFixed(2)}` : `$${Math.round(n).toLocaleString("en-US")}`);

/** A line under a switch, and whether it says something went wrong. */
export interface Line {
  text: string;
  error?: true;
}

/** Where the repository's Concept stands, under its switch. */
export function documentLine(s: IndexStatus): Line | undefined {
  if (!s.document) return undefined;
  if (s.edited) return { text: "Edited by someone, so left as it is" };
  if (s.concept) return { text: `${s.concept}${s.documented ? `, at ${short(s.documented)}` : ""}` };
  return { text: "Waiting to be documented" };
}

/** Where the index stands, under its switch. `problem`: why the box indexes nothing. */
export function indexLine(s: IndexStatus, problem?: string): Line | undefined {
  if (!s.index) return undefined;
  if (s.failed) return { text: `Failed at ${short(s.failed)}${s.problem ? `: ${s.problem}` : ""}`, error: true };
  if (s.commit) return { text: `At ${short(s.commit)}${s.nodes === undefined ? "" : `, ${s.nodes.toLocaleString("en-US")} nodes`}` };
  if (problem) return { text: problem, error: true };
  return { text: "Waiting to be indexed" };
}

/** Where the descriptions stand, under their switch: what they cost before they are on. */
export function describeLine(s: IndexStatus): Line | undefined {
  if (!s.index) return undefined;
  const spent = s.spent ? `${dollars(s.spent)} spent` : "";
  const and = spent ? `, ${spent}` : "";
  if (s.describe) return { text: `${s.commit && s.described === s.commit ? "Described" : "Describing"}${and}` };
  if (s.estimate !== undefined) return { text: `About ${dollars(s.estimate)} the first time${and}` };
  return spent ? { text: spent } : undefined;
}

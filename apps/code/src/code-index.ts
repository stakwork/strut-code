/**
 * A repository's code index: stadeum/code-graph's, when the box has it. A
 * Concept of the repository's own, written by a model from its docs
 * (stadeum/code-graph 0.7.0), the index of its code (its files, functions
 * and what calls what), its descriptions, written by a model and so
 * paid for (stadeum/code-graph 0.4.0), and a Concept for each of its
 * features, kept up by a model as its pull requests merge (0.8.0), are
 * each off until a person turns them on. The repository dialog shows each
 * as a switch, with where it stands: its Concept first and its features
 * last, each only once code-graph answers it.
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
  /** It has a Concept for each of its features, under its own. Absent from a code-graph from before 0.8.0, which has no such switch. */
  features?: boolean;
  /** How many feature Concepts it has, when the newest change read was made, how many changes wait for the next sweep, and what mapping them has cost, in dollars. */
  feature_count?: number;
  swept?: string;
  changes_left?: number;
  features_spent?: number;
  /** How far back its first list of features reads, in days, and how detailed it is: a person's choices, read only for that first list. */
  lookback_days?: number;
  feature_detail?: Detail;
}

/** How detailed a first list of features is: fewer or more features than the repository's size gives. Unset: by its size. */
export type Detail = "fewer" | "more";

/** What `settings` turns on or off: a switch left out stays as it is. With its features, how far back their first list reads and how detailed it is (null: the default). */
export type Switches = { document?: boolean; index?: boolean; describe?: boolean; features?: boolean; lookback_days?: number; feature_detail?: Detail | null };

/** What a look found: the repository's index (and why the box indexes nothing), or a box without code-graph. */
export type IndexRead = { status: IndexStatus; problem?: string } | { unsupported: string };

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);

/** code-graph's answer for one repository, read as far as it says what this page shows. */
export function statusOf(url: string, raw: unknown): IndexStatus {
  const r = (raw ?? {}) as Record<string, unknown>;
  const fields = {
    document: bool(r["document"]),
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
    features: bool(r["features"]),
    feature_count: num(r["feature_count"]),
    swept: str(r["swept"]),
    changes_left: num(r["changes_left"]),
    features_spent: num(r["features_spent"]),
    lookback_days: num(r["lookback_days"]),
    feature_detail: r["feature_detail"] === "fewer" || r["feature_detail"] === "more" ? (r["feature_detail"] as Detail) : undefined,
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

/** Turn a repository's Concept, its index, its descriptions or its features on or off: what it is now, which may have moved another switch with it. Throws what code-graph refused. */
export async function changeIndex(run: Run, url: string, set: Switches): Promise<IndexStatus> {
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

const counted = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/** The day a time falls on, as a person reads it: with its year when that is not this one. */
function day(iso: string, now: number): string | undefined {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const d = new Date(t);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}

/** Where its features stand, under their switch: how many, how far their changes are read, how many wait, what they cost. Turned off, they stay, and so does what it says of them. */
export function featuresLine(s: IndexStatus, now = Date.now()): Line | undefined {
  if (s.features === undefined) return undefined;
  const read = s.swept ? day(s.swept, now) : undefined;
  const facts = [
    s.feature_count ? counted(s.feature_count, "feature") : "",
    read ? `read up to ${read}` : "",
    s.features && s.changes_left ? `${counted(s.changes_left, "change")} left` : "",
    s.features_spent ? `${dollars(s.features_spent)} spent` : "",
  ].filter(Boolean);
  if (facts.length) {
    const text = facts.join(", ");
    return { text: text.charAt(0).toUpperCase() + text.slice(1) };
  }
  if (s.features) return { text: "Waiting to be mapped" };
  // Turning it on turns the repository's Concept on too: its features go under it.
  if (s.index && s.document === false) return { text: "Turns Document it on too" };
  return undefined;
}

/**
 * What flipping Map its features does. On: ask first how far back and how
 * detailed their first list is ("ask"), or, once that list is made (it has
 * `swept`, and code-graph reads the two no more), turn them on. Off while
 * that is asked: nothing was turned on, so only stop asking ("close").
 */
export function featuresSwitch(s: IndexStatus, on: boolean, asking: boolean): "ask" | "close" | Switches {
  if (!on) return asking ? "close" : { features: false };
  return s.swept ? { features: true } : "ask";
}

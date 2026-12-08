// A workspace's environments as a table, its pure parts: its repositories
// down, its environments across, each cell as `stadeum/code/environments`
// read it and where it stands against the cell on its left. Tested by
// package.test.ts.

/** One of the box's environments. */
export interface BoxEnv {
  name: string;
  tag?: string;
  branch?: string;
  prerelease?: boolean;
  order?: number;
  workspaces: string[];
}

/** One change waiting for a cell, or only on it. */
export interface Change {
  commit: string;
  title: string;
  number?: number;
  date: string;
}

/** What one cell has that another lacks: how many in all, and the newest. */
export interface Between {
  count: number;
  changes: Change[];
}

/** One repository in one environment, as it was read. */
export interface Cell {
  repository: string;
  environment: string;
  address?: string;
  commit?: string;
  version?: string;
  release?: string;
  built?: string;
  waiting?: Between;
  only?: Between;
  problem?: string;
}

export type Ships = "image" | "branch" | "release";

/** What `stadeum/code/environments { workspace }` answers. */
export interface EnvRead {
  environments: BoxEnv[];
  workspaces: Array<{ name: string; environments: string[]; repositories: Array<{ url: string; name: string; branch?: string; ships?: Ships; image?: string; promote?: string }>; cells: Cell[] }>;
  /** Why no cell says what waits for it. */
  problem?: string;
}

/** One repository in one environment, as its column shows it. */
export interface Slot {
  environment: string;
  cell?: Cell;
  /** What it reads: `:stable`, `@main`, a release's tag. */
  reads: string;
  /** What the cell on its left reads: for the first, the default branch, `@main`. */
  left?: string;
}

export interface Row {
  url: string;
  name: string;
  ships?: Ships;
  image?: string;
  /** What its CI runs to promote it, for an image or releases. */
  promote?: string;
  /** One for each environment, in its column: none for a repository that
   *  ships no way. */
  cells: Slot[];
}

/** Whether Promote can move it in `environment`: a branch always, an image
 *  or releases with a promote workflow, never an image's first environment
 *  (its tag, `latest`, moves on each publish). */
export const promotes = (r: Pick<Row, "ships" | "promote" | "cells">, environment: string): boolean =>
  r.ships === "branch" || (!!r.ships && !!r.promote && !(r.ships === "image" && r.cells[0]?.environment === environment));

/** What a cell reads, as its first line names it: an image's tag
 *  (`:latest`), a branch (`@main`), or the release's tag. */
export function readsOf(ships: Ships | undefined, env: Pick<BoxEnv, "tag" | "branch">, cell?: Cell): string {
  if (ships === "image") return env.tag ? `:${env.tag}` : "";
  if (ships === "branch") return env.branch ? `@${env.branch}` : "";
  if (ships === "release") return cell?.release ?? "";
  return "";
}

/** Its version beside it, when it has one a release's tag does not say already. */
export const versionOf = (ships: Ships | undefined, cell?: Cell): string => (ships === "image" ? (cell?.version ?? "") : "");

/** One workspace's table: its environments in their order, and a row for
 *  each repository. */
export function table(read: EnvRead | undefined, workspace: string): { environments: BoxEnv[]; rows: Row[] } {
  const w = read?.workspaces.find((x) => x.name === workspace);
  if (!read || !w) return { environments: [], rows: [] };
  const envs = w.environments.map((n) => read.environments.find((e) => e.name === n)).filter((e): e is BoxEnv => !!e);
  const at = new Map(w.cells.map((c) => [`${c.repository} ${c.environment}`, c]));
  const rows = w.repositories.map((r): Row => {
    let left = r.branch ? `@${r.branch}` : undefined;
    const cells = r.ships
      ? envs.map((e): Slot => {
          const cell = at.get(`${r.url} ${e.name}`);
          const reads = readsOf(r.ships, e, cell);
          const slot: Slot = { environment: e.name, ...(cell ? { cell } : {}), reads, ...(left ? { left } : {}) };
          left = reads || undefined;
          return slot;
        })
      : [];
    return { url: r.url, name: r.name, ...(r.ships ? { ships: r.ships } : {}), ...(r.image ? { image: r.image } : {}), ...(r.promote ? { promote: r.promote } : {}), cells };
  });
  return { environments: envs, rows };
}

/** The card's top line: what waits for each environment, the last first
 *  ("9 waiting for prod · 2 for staging"), or "Everything is on prod" once
 *  every cell said where it stands and nothing waits. */
export function summary(environments: readonly BoxEnv[], rows: readonly Row[]): string {
  const last = environments[environments.length - 1];
  if (!last) return "";
  const waits = new Map<string, number>();
  let known = true;
  for (const r of rows) {
    for (const s of r.cells) {
      if (!s.cell?.waiting) known = false;
      else if (s.cell.waiting.count) waits.set(s.environment, (waits.get(s.environment) ?? 0) + s.cell.waiting.count);
    }
  }
  const parts = [...environments]
    .reverse()
    .filter((e) => waits.get(e.name))
    .map((e, i) => `${waits.get(e.name)} ${i ? "for" : "waiting for"} ${e.name}`);
  if (parts.length) return parts.join(" · ");
  return known && rows.some((r) => r.cells.length) ? `Everything is on ${last.name}` : "";
}

/** How many a list holds, in words: pull requests when every one listed
 *  is one, else changes. */
export function countOf(b: Between): string {
  const word = b.changes.length && b.changes.every((c) => c.number !== undefined) ? "pull request" : "change";
  return `${b.count} ${word}${b.count === 1 ? "" : "s"}`;
}

/** A list as notes to paste: one line each, the number after the title as
 *  GitHub writes it. */
export const notes = (b: Between): string => b.changes.map((c) => `- ${c.title}${c.number !== undefined ? ` (#${c.number})` : ""}`).join("\n") + "\n";

/** A commit's page on its forge: GitHub, GitLab and Forgejo all answer
 *  `<repository>/commit/<sha>`. */
export const commitLink = (repository: string, commit: string) => `${repository}/commit/${commit}`;

/** How long ago, short: "5 min", "3 h", "2 d". */
export function since(iso: string | undefined, now: number): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return "";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} d`;
}

/** "4 h ago", or "just now". */
export function ago(iso: string | undefined, now: number): string {
  const s = since(iso, now);
  return !s ? "" : s === "0 min" ? "just now" : `${s} ago`;
}

/** Whether a way of shipping takes a promote workflow: a branch needs none, Promote moves it. */
export const takesPromote = (ships: Ships | "none") => ships === "image" || ships === "release";

/** The `stadeum/code/ships` config a repository's settings send: Not
 *  shipped clears it, an image keeps its address, and an image or releases
 *  its promote workflow (empty clears it). */
export const shipsConfig = (url: string, ships: Ships | "none", image: string, promote = "") => ({
  repository: url,
  ships,
  ...(ships === "image" ? { image } : {}),
  ...(takesPromote(ships) ? { promote } : {}),
});

/** How a repository ships, as its row says it. */
export const shipsLabel = (s?: Ships) => (s === "image" ? "Image" : s === "branch" ? "Branches" : s === "release" ? "Releases" : "Not shipped");

/** An environment's settings, short: `:stable · @stable`. */
export const envDetail = (e: Pick<BoxEnv, "tag" | "branch" | "prerelease">) => [e.tag ? `:${e.tag}` : "", e.branch ? `@${e.branch}` : "", e.prerelease ? "pre-releases" : ""].filter(Boolean).join(" · ");

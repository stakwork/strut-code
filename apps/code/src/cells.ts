// A workspace's environments as a table, its pure parts: its repositories
// down, its environments across, each cell as `stadeum/code/environments`
// read it. Tested by package.test.ts.

/** One of the box's environments. */
export interface BoxEnv {
  name: string;
  tag?: string;
  branch?: string;
  prerelease?: boolean;
  order?: number;
  workspaces: string[];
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
  problem?: string;
}

export type Ships = "image" | "branch" | "release";

/** What `stadeum/code/environments { workspace }` answers. */
export interface EnvRead {
  environments: BoxEnv[];
  workspaces: Array<{ name: string; environments: string[]; repositories: Array<{ url: string; name: string; ships?: Ships; image?: string }> }>;
  cells: Cell[];
}

export interface Row {
  url: string;
  name: string;
  ships?: Ships;
  image?: string;
  /** One for each environment, in its column: none for a repository that
   *  ships no way. `same` when it runs what the cell to its left runs. */
  cells: Array<{ environment: string; cell?: Cell; same: boolean }>;
}

/** One workspace's table: its environments in their order, and a row for
 *  each repository. */
export function table(read: EnvRead | undefined, workspace: string): { environments: BoxEnv[]; rows: Row[] } {
  const w = read?.workspaces.find((x) => x.name === workspace);
  if (!read || !w) return { environments: [], rows: [] };
  const envs = w.environments.map((n) => read.environments.find((e) => e.name === n)).filter((e): e is BoxEnv => !!e);
  const at = new Map(read.cells.map((c) => [`${c.repository} ${c.environment}`, c]));
  const rows = w.repositories.map((r): Row => {
    let left: Cell | undefined;
    const cells = envs.map((e) => {
      const cell = r.ships ? at.get(`${r.url} ${e.name}`) : undefined;
      const same = !!cell?.commit && !!left?.commit && cell.commit === left.commit;
      left = cell;
      return { environment: e.name, ...(cell ? { cell } : {}), same };
    });
    return { url: r.url, name: r.name, ...(r.ships ? { ships: r.ships } : {}), ...(r.image ? { image: r.image } : {}), cells };
  });
  return { environments: envs, rows };
}

/** What a cell shows: its version, else its short commit. */
export const shortOf = (c: Cell): string => c.version ?? c.commit?.slice(0, 7) ?? "";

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

/** How a repository ships, as its row says it. */
export const shipsLabel = (s?: Ships) => (s === "image" ? "Image" : s === "branch" ? "Branches" : s === "release" ? "Releases" : "Not shipped");

/** An environment's settings, short, under its name: `:stable · @stable`. */
export const envDetail = (e: Pick<BoxEnv, "tag" | "branch" | "prerelease">) => [e.tag ? `:${e.tag}` : "", e.branch ? `@${e.branch}` : "", e.prerelease ? "pre-releases" : ""].filter(Boolean).join(" · ");

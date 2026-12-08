/**
 * Environments: what each one runs (PLAN.md). An environment is a name
 * pointing at a version of each repository: the image tag it runs, the
 * branch it runs, and whether it takes pre-releases. A repository says how
 * it ships (`ships`): as an image, at the environment's tag; as a branch,
 * the environment's branch; or by releases, its newest version tag. A cell
 * (one repository in one environment) is read live, when it is asked for.
 *
 * An image's tag is asked of its registry, over the run's `http`, as any
 * registry answers it: the manifest, then its config, whose
 * `org.opencontainers.image.revision` label is the commit it was built from.
 * A branch or a release is asked of the repository's remote through strut's
 * `git/remote-refs`, as the run's person, with their own token for its host.
 */
import {
  address,
  askRemote,
  asker,
  DEPLOYS_TO,
  ENVIRONMENT,
  findRepository,
  graph,
  readList,
  remoteProblem,
  WORKSPACE_NAME,
  workspaceName,
  type Asker,
  type Ctx,
  type Env,
  type Http,
  type List,
  type Repo,
  type Ships,
  type Space,
} from "./_code.js";

// ── names ─────────────────────────────────────────────────────────────────

/** An environment's name as given, lowercased and checked: a workspace's
 *  grammar. */
export function environmentName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!WORKSPACE_NAME.test(name)) throw new Error(`"${String(raw)}" is not an environment's name: lowercase letters, digits, '.', '_' and '-', at most 63, starting with a letter or digit, such as prod`);
  return name;
}

/** An image tag, as registries take one. */
const TAG = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;
/** A branch's name, as `git/remote-refs` is asked for it. */
const BRANCH = /^[A-Za-z0-9_][A-Za-z0-9._/-]{0,199}$/;

/** A field of an environment as a change gives it: undefined keeps it, ""
 *  or null clears it, anything else is checked. */
function field(raw: unknown, ok: (s: string) => boolean, what: string): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!ok(s)) throw new Error(`"${String(raw)}" is not ${what}`);
  return s;
}

export const tagOf = (raw: unknown) => field(raw, (s) => TAG.test(s), "an image tag: letters, digits, '_', '.' and '-', such as stable");
export const branchOf = (raw: unknown) =>
  field(raw, (s) => BRANCH.test(s) && !s.includes("..") && !s.includes("//") && !/[/.]$/.test(s) && !s.endsWith(".lock"), "a branch's name, such as main");

// ── an image's address ────────────────────────────────────────────────────

const DOMAIN_PART = "(?:[a-z0-9]|[a-z0-9][a-z0-9-]*[a-z0-9])";
const DOMAIN = new RegExp(`^${DOMAIN_PART}(?:\\.${DOMAIN_PART})*(?::[0-9]{1,5})?$`);
const PATH_PART = /^[a-z0-9]+(?:(?:[._]|__|-+)[a-z0-9]+)*$/;
const IMAGE_EXAMPLE = "such as ghcr.io/acme/app";
/** Hosts a registry is asked over plain http: this machine. */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The first part of an image's address names its registry when it looks
 *  like a host: a dot, a port, or `localhost`. Otherwise it is Docker Hub's. */
const namesRegistry = (parts: string[]) => parts.length > 1 && (parts[0]!.includes(".") || parts[0]!.includes(":") || parts[0] === "localhost");

/** An image's address with no tag, checked and written one way (lowercase):
 *  `ghcr.io/acme/app`, `acme/app` on Docker Hub. */
export function imageAddress(raw: unknown): string {
  const given = typeof raw === "string" ? raw.trim() : "";
  if (!given) throw new Error(`an image's address is where it is published, ${IMAGE_EXAMPLE}`);
  if (given.length > 255) throw new Error("that image's address is over 255 characters");
  if (/^[a-z]+:\/\//i.test(given)) throw new Error(`${given}: an image's address has no scheme, ${IMAGE_EXAMPLE}`);
  if (given.includes("@")) throw new Error(`${given}: give the image's address without its digest`);
  const lower = given.toLowerCase();
  const parts = lower.split("/");
  if (parts[parts.length - 1]!.includes(":")) throw new Error(`${given}: give the image's address without its tag; each environment says which tag it runs`);
  const path = namesRegistry(parts) ? parts.slice(1) : parts;
  if (namesRegistry(parts) && !DOMAIN.test(parts[0]!)) throw new Error(`${given}: "${parts[0]}" is not a registry's host`);
  if (!path.length || !path.every((p) => PATH_PART.test(p))) throw new Error(`${given} is not an image's address, ${IMAGE_EXAMPLE}`);
  return lower;
}

/** Where an image's registry answers, and the image's name there. */
export function registryOf(image: string): { base: string; name: string } {
  const parts = image.split("/");
  const host = namesRegistry(parts) ? parts[0]! : "docker.io";
  const path = namesRegistry(parts) ? parts.slice(1) : parts;
  const hub = host === "docker.io" || host === "index.docker.io";
  const api = hub ? "registry-1.docker.io" : host;
  const scheme = LOOPBACK.has(api.replace(/:\d+$/, "")) ? "http" : "https";
  return { base: `${scheme}://${api}`, name: hub && path.length === 1 ? `library/${path[0]}` : path.join("/") };
}

// ── reading an image's tag ────────────────────────────────────────────────

/** What one cell read: the commit it runs, its version when it has one, and
 *  when it was built, or why it could not be read. */
export interface Read {
  commit?: string;
  version?: string;
  built?: string;
  problem?: string;
}

const MANIFESTS = [
  "application/vnd.oci.image.index.v1+json",
  "application/vnd.docker.distribution.manifest.list.v2+json",
  "application/vnd.oci.image.manifest.v1+json",
  "application/vnd.docker.distribution.manifest.v2+json",
].join(", ");
const REVISION = "org.opencontainers.image.revision";
const VERSION_LABEL = "org.opencontainers.image.version";
/** A version worth showing: `0.43`, `v0.5.0`, `1.2.3-rc.1`. An image's
 *  version label is often a tag's name (`latest`, `main`), which is not. */
const VERSION = /^v?\d+(?:\.\d+){1,3}(?:[-+][0-9A-Za-z.-]+)?$/;
const COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i;
const TIMEOUT = 20_000;

const parsed = (body: unknown): any => {
  if (typeof body !== "string") return body;
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
};

/** An anonymous pull token, as a registry's `401` says where to get one
 *  (`WWW-Authenticate: Bearer realm=…,service=…,scope=…`). Asked only of an
 *  https realm, or http on this machine; none otherwise. */
async function pullToken(http: Http, challenge: string | undefined): Promise<string | undefined> {
  const m = /^Bearer\s+(.*)$/i.exec(challenge ?? "");
  if (!m) return undefined;
  const params = Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1]!.toLowerCase(), x[2]!]));
  const realm = params["realm"];
  if (!realm || !URL.canParse(realm)) return undefined;
  const u = new URL(realm);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && LOOPBACK.has(u.hostname))) return undefined;
  const query: Record<string, string> = {};
  for (const k of ["service", "scope"]) if (params[k]) query[k] = params[k]!;
  const res = await http(realm, { query, timeout: TIMEOUT });
  const body = parsed(res.body);
  const token = body?.token ?? body?.access_token;
  return res.ok && typeof token === "string" ? token : undefined;
}

/**
 * Which commit `image:tag` was built from, asked of its registry: the tag's
 * manifest (for a list of platforms, linux/amd64's), then its config, whose
 * labels say the commit and the version. No token but an anonymous pull
 * token, so only a public image reads.
 */
export async function readImage(http: Http | undefined, image: string, tag: string): Promise<Read> {
  const at = `${image}:${tag}`;
  if (!http) return { problem: `${at} can't be read here: this strut gives a step no http` };
  const { base, name } = registryOf(image);
  let token: string | undefined;
  let asked = false;
  const get = async (path: string, accept?: string) => {
    const ask = () => http(`${base}/v2/${name}/${path}`, { headers: { ...(accept ? { accept } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, timeout: TIMEOUT });
    let res = await ask();
    if (res.status === 401 && !asked) {
      asked = true;
      token = await pullToken(http, res.headers["www-authenticate"]);
      if (token) res = await ask();
    }
    return res;
  };
  const failed = (status: number) =>
    status === 404 ? `${at} is not there: its registry has no such tag` : status === 401 || status === 403 ? `${at} is private, and only a public image is read here` : `${at} could not be read: its registry answered ${status}`;
  try {
    let res = await get(`manifests/${encodeURIComponent(tag)}`, MANIFESTS);
    if (!res.ok) return { problem: failed(res.status) };
    let doc = parsed(res.body);
    if (Array.isArray(doc?.manifests)) {
      const list = doc.manifests as Array<{ digest?: string; platform?: { os?: string; architecture?: string } }>;
      const pick = list.find((m) => m.platform?.os === "linux" && m.platform?.architecture === "amd64") ?? list.find((m) => m.platform?.os && m.platform.os !== "unknown") ?? list[0];
      if (!pick?.digest) return { problem: `${at} lists no image` };
      res = await get(`manifests/${pick.digest}`, MANIFESTS);
      if (!res.ok) return { problem: failed(res.status) };
      doc = parsed(res.body);
    }
    const config = doc?.config?.digest;
    if (typeof config !== "string") return { problem: `${at} is not an image this can read` };
    res = await get(`blobs/${config}`);
    if (!res.ok) return { problem: failed(res.status) };
    const cfg = parsed(res.body);
    const labels = (cfg?.config?.Labels ?? {}) as Record<string, unknown>;
    const commit = typeof labels[REVISION] === "string" && COMMIT.test(labels[REVISION] as string) ? (labels[REVISION] as string).toLowerCase() : undefined;
    const version = typeof labels[VERSION_LABEL] === "string" && VERSION.test(labels[VERSION_LABEL] as string) ? (labels[VERSION_LABEL] as string) : undefined;
    const built = typeof cfg?.created === "string" && !Number.isNaN(Date.parse(cfg.created)) ? (cfg.created as string) : undefined;
    return {
      ...(commit ? { commit } : {}),
      ...(version ? { version } : {}),
      ...(built ? { built } : {}),
      ...(commit ? {} : { problem: `${at} does not say which commit it was built from: its image has no ${REVISION} label` }),
    };
  } catch (e) {
    return { problem: `${at} could not be read: ${(e instanceof Error ? e.message : String(e)).split("\n")[0]}` };
  }
}

// ── releases ──────────────────────────────────────────────────────────────

/** A release's version, from its tag's name: `v1.4.0`, `1.4`, `v1.5.0-rc.1`
 *  (a pre-release). Build metadata (`+…`) is left out of the order. */
const RELEASE = /^v?(\d+)\.(\d+)(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

interface Version {
  nums: number[];
  pre?: string[];
}

export function versionOf(tag: string): Version | undefined {
  const m = RELEASE.exec(tag);
  if (!m) return undefined;
  return { nums: [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)], ...(m[4] ? { pre: m[4].split(".") } : {}) };
}

/** Semantic versioning's order: the numbers, then a release above its
 *  pre-releases, which are ordered by their parts. */
export function compareVersions(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return a.nums[i]! - b.nums[i]!;
  if (!a.pre || !b.pre) return a.pre ? -1 : b.pre ? 1 : 0;
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i]!;
    const y = b.pre[i]!;
    if (x === y) continue;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) return Number(x) - Number(y);
    if (nx !== ny) return nx ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return a.pre.length - b.pre.length;
}

/** The newest release among tag names, or the newest counting
 *  pre-releases; none when no tag is named as a version. */
export function newestRelease(tags: readonly string[], prerelease: boolean): string | undefined {
  let best: { tag: string; v: Version } | undefined;
  for (const tag of tags) {
    const v = versionOf(tag);
    if (!v || (v.pre && !prerelease)) continue;
    if (!best || compareVersions(v, best.v) > 0) best = { tag, v };
  }
  return best?.tag;
}

// ── a repository's branches and tags ──────────────────────────────────────

const REMOTE_REFS = "git/remote-refs";

/** A remote's refs matching `patterns`, asked through strut's
 *  `git/remote-refs` as the run's person; a failure said as a person can
 *  act on it. */
async function readRefs(ctx: Ctx, url: string, patterns: string[], as: () => Promise<Asker>): Promise<Map<string, string>> {
  const def = ctx.registry?.[REMOTE_REFS];
  if (!def) throw new Error(`this strut can't read a repository's branches or releases: that needs strut's ${REMOTE_REFS} step (stakwork/strut#1097)`);
  try {
    const out = (await def.run(def.input.parse({ repo: url, patterns, timeoutMs: 30_000 }), ctx)) as { refs: Array<{ name: string; commit: string }> };
    return new Map(out.refs.map((r) => [r.name, r.commit]));
  } catch (e) {
    throw new Error(remoteProblem(url, e instanceof Error ? e.message : String(e), await as()));
  }
}

// ── cells ─────────────────────────────────────────────────────────────────

/** One repository in one environment: what was read and from where. */
export interface Cell extends Read {
  repository: string;
  environment: string;
  /** What was read: `ghcr.io/acme/app:stable`, `<url>@stable`, `<url>` releases. */
  address?: string;
  /** The release's tag, for a repository that ships by releases. */
  release?: string;
  /** What the cell on its left has that it lacks (the first: the head of
   *  the repository's default branch). */
  waiting?: Between;
  /** What it has that the cell on its left lacks: a fix made straight on it. */
  only?: Between;
  /** It has the commit asked about. */
  has?: boolean;
}

/** Run `jobs` four at a time. */
async function fours<T>(jobs: Array<() => Promise<T>>): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, jobs.length) }, async () => {
      for (let i = next++; i < jobs.length; i = next++) out[i] = await jobs[i]!();
    }),
  );
  return out;
}

/**
 * Every cell of `spaces`: each repository that ships, in each environment
 * its workspace uses. A cell is the same whichever workspace shows it, so
 * each is read once; a registry tag once, and a repository's refs in one
 * request for all of its environments.
 */
export async function readCells(ctx: Ctx, list: List, spaces: readonly Space[], only?: string): Promise<Cell[]> {
  const repoOf = new Map(list.repositories.map((r) => [r.url, r]));
  const envOf = new Map(list.environments.map((e) => [e.name, e]));
  const pairs = new Map<string, { repo: Repo; env: Env }>();
  for (const w of spaces) {
    for (const url of w.repositories) {
      if (only !== undefined && url !== only) continue;
      const repo = repoOf.get(url);
      if (!repo?.ships) continue;
      for (const name of w.environments) {
        const env = envOf.get(name);
        if (env) pairs.set(`${url} ${name}`, { repo, env });
      }
    }
  }
  // What to ask: each image tag once, each repository's refs once.
  const images = new Map<string, { image: string; tag: string }>();
  const refs = new Map<string, Set<string>>();
  for (const { repo, env } of pairs.values()) {
    if (repo.ships === "image" && repo.image && env.tag) images.set(`${repo.image}:${env.tag}`, { image: repo.image, tag: env.tag });
    else if (repo.ships === "branch" && env.branch) (refs.get(repo.url) ?? refs.set(repo.url, new Set()).get(repo.url)!).add(`refs/heads/${env.branch}`);
    else if (repo.ships === "release") (refs.get(repo.url) ?? refs.set(repo.url, new Set()).get(repo.url)!).add("refs/tags/*");
  }
  let named: Promise<Asker> | undefined;
  const as = () => (named ??= asker(ctx));
  const imageKeys = [...images.keys()];
  const refKeys = [...refs.keys()];
  const answers = await fours<Read | Map<string, string> | Error>([
    ...imageKeys.map((k) => () => readImage(ctx.services?.http, images.get(k)!.image, images.get(k)!.tag)),
    ...refKeys.map((url) => () => readRefs(ctx, url, [...refs.get(url)!].sort(), as).catch((e: unknown) => (e instanceof Error ? e : new Error(String(e))))),
  ]);
  const imageRead = new Map(imageKeys.map((k, i) => [k, answers[i] as Read]));
  const refsRead = new Map(refKeys.map((url, i) => [url, answers[imageKeys.length + i] as Map<string, string> | Error]));

  const cells: Cell[] = [];
  for (const { repo, env } of pairs.values()) {
    const cell: Cell = { repository: repo.url, environment: env.name };
    if (repo.ships === "image") {
      if (!repo.image) cell.problem = `${repo.name} ships as an image, and says no image's address`;
      else if (!env.tag) cell.problem = `${env.name} says no image tag`;
      else Object.assign(cell, { address: `${repo.image}:${env.tag}` }, imageRead.get(`${repo.image}:${env.tag}`));
    } else if (repo.ships === "branch") {
      if (!env.branch) cell.problem = `${env.name} says no branch`;
      else {
        const read = refsRead.get(repo.url)!;
        cell.address = `${repo.url}@${env.branch}`;
        if (read instanceof Error) cell.problem = read.message;
        else {
          const commit = read.get(`refs/heads/${env.branch}`);
          if (commit) cell.commit = commit;
          else cell.problem = `${repo.name} has no branch ${env.branch}`;
        }
      }
    } else {
      const read = refsRead.get(repo.url)!;
      cell.address = repo.url;
      if (read instanceof Error) cell.problem = read.message;
      else {
        const tags = [...read.keys()].filter((n) => n.startsWith("refs/tags/")).map((n) => n.slice("refs/tags/".length));
        const tag = newestRelease(tags, env.prerelease === true);
        if (tag) Object.assign(cell, { release: tag, version: tag, commit: read.get(`refs/tags/${tag}`) });
        else cell.problem = `${repo.name} has no ${env.prerelease ? "release or pre-release" : "release"}: no tag named as a version, such as v1.0.0`;
      }
    }
    cells.push(cell);
  }
  return cells.sort((a, b) => a.repository.localeCompare(b.repository) || (envOf.get(a.environment)?.order ?? 0) - (envOf.get(b.environment)?.order ?? 0) || a.environment.localeCompare(b.environment));
}

// ── what waits for a cell ─────────────────────────────────────────────────

const COMPARE = "git/compare";
/** Said once, beside cells read as before, by a strut with no `git/compare`. */
export const NO_COMPARE = `this strut can't say what waits for an environment: that needs strut's ${COMPARE} step (stakwork/strut#1098)`;
/** The most pairs `git/compare` answers in one call. */
const PAIRS = 20;
/** The most changes a cell lists unless asked for more, and the most it may be. */
export const LISTED = 20;
export const MOST_LISTED = 200;

/** A commit as `git/compare` lists it: first parent only, so a merged pull
 *  request is one. `body` is the first line of its message's body. */
export interface Listed {
  commit: string;
  subject: string;
  body?: string;
  date: string;
  merge: boolean;
}

/** One pair as `git/compare` answers it. */
export interface Compared {
  base: string;
  head: string;
  ahead?: Listed[];
  aheadCount?: number;
  behindCount?: number;
  problem?: string;
}

/** One change as a cell lists it: its pull request's title, the number the
 *  text gives, and when it was committed (for a merge: when it merged). */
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

const MERGED_PR = /^Merge pull request #(\d+)\b/;
const SQUASHED_PR = /\s*\(#(\d+)\)\s*$/;

/**
 * A commit as one line of what is waiting: its pull request's title, as a
 * forge's "Generate release notes" lists it, read from git alone. A merge's
 * title is the first line of its body when it has one (GitHub writes the
 * pull request's title under "Merge pull request #1092 from …"), otherwise
 * the subject, which is a squash merge's title, ending "(#1092)". The number
 * is the one the text gives, left off the title.
 */
export function changeOf(c: Listed): Change {
  const subject = c.subject.trim();
  const body = c.body?.trim();
  const merged = MERGED_PR.exec(subject);
  let title = (c.merge || merged) && body ? body : subject;
  let number = merged ? Number(merged[1]) : undefined;
  const squashed = SQUASHED_PR.exec(title);
  if (squashed && (number === undefined || number === Number(squashed[1])) && squashed.index > 0) {
    number = Number(squashed[1]);
    title = title.slice(0, squashed.index);
  }
  return { commit: c.commit, title, ...(number ? { number } : {}), date: c.date };
}

/** What `git/compare` listed, as a cell keeps it: at most `limit`. */
export const between = (c: Compared, limit: number): Between => ({ count: c.aheadCount ?? c.ahead?.length ?? 0, changes: (c.ahead ?? []).slice(0, limit).map(changeOf) });

/** What a cell is compared with: the cell on its left in its workspace, or,
 *  for the first, the head of the repository's default branch, by name so
 *  `git/compare` reads it live. None when that is not known. */
type Left = { ref: string } | undefined;

const pairKey = (base: string, head: string) => `${base} ${head}`;

/** What is asked of `git/compare` for one repository, and what each cell
 *  of each workspace takes from the answers. */
interface Plan {
  pairs: Map<string, { base: string; head: string }>;
  takes: Array<{ cell: Cell; waiting?: string; only?: string; same?: true; has?: string }>;
}

/**
 * Each workspace's cells, each with where it stands against the cell on its
 * left in that workspace, the first against the head of the repository's
 * default branch: what is `waiting` for it and what is `only` on it. Two
 * cells with the same commit are not compared. A cell with a problem, or
 * whose left has one, says nothing. With a `commit` (in `repository`), each
 * of that repository's cells also says whether it `has` it, and `commit`
 * says whether the head of its default branch has it.
 *
 * Where a cell stands depends on its workspace: one that uses staging and
 * prod compares prod with staging, one that uses prod alone with the
 * default branch. So each workspace gets its own cells. A cell is read once
 * (`readCells`), and each pair is asked once: a repository's in one call
 * (twenty a call), four repositories at a time.
 */
export async function compareCells(
  ctx: Ctx,
  list: List,
  spaces: readonly Space[],
  read: readonly Cell[],
  ask: { repository?: string; commit?: string; limit?: number } = {},
): Promise<{ workspaces: Array<{ name: string; cells: Cell[] }>; problem?: string; commit?: { repository: string; commit: string; branch?: string; has?: boolean; problem?: string } }> {
  const limit = ask.limit ?? LISTED;
  const repoOf = new Map(list.repositories.map((r) => [r.url, r]));
  const at = new Map(read.map((c) => [`${c.repository} ${c.environment}`, c]));
  const plans = new Map<string, Plan>();
  const planOf = (url: string) => plans.get(url) ?? plans.set(url, { pairs: new Map(), takes: [] }).get(url)!;
  const want = (plan: Plan, base: string, head: string) => {
    const key = pairKey(base, head);
    plan.pairs.set(key, { base, head });
    return key;
  };

  const workspaces = spaces.map((w) => {
    const cells: Cell[] = [];
    for (const url of w.repositories) {
      if (ask.repository !== undefined && url !== ask.repository) continue;
      const repo = repoOf.get(url);
      if (!repo?.ships) continue;
      let left: Left = repo.branch ? { ref: repo.branch } : undefined;
      for (const name of w.environments) {
        const found = at.get(`${url} ${name}`);
        if (!found) continue;
        const cell: Cell = { ...found };
        cells.push(cell);
        const plan = planOf(url);
        const take: Plan["takes"][number] = { cell };
        if (cell.commit && left) {
          if (left.ref === cell.commit) take.same = true;
          else {
            take.waiting = want(plan, cell.commit, left.ref);
            take.only = want(plan, left.ref, cell.commit);
          }
        }
        if (ask.commit && ask.repository === url && cell.commit) take.has = want(plan, cell.commit, ask.commit);
        plan.takes.push(take);
        left = cell.commit && !cell.problem ? { ref: cell.commit } : undefined;
      }
    }
    return { name: w.name, cells };
  });

  // Whether the head of the default branch has the commit: merged, for a
  // pull request's merge commit.
  const asked = ask.commit && ask.repository ? repoOf.get(ask.repository) : undefined;
  const branchKey = ask.commit && asked?.branch ? want(planOf(asked.url), asked.branch, ask.commit) : undefined;
  const commit = ask.commit && ask.repository ? { repository: ask.repository, commit: ask.commit, ...(asked?.branch ? { branch: asked.branch } : {}) } : undefined;

  const def = ctx.registry?.[COMPARE];
  if (!def) return { workspaces, problem: NO_COMPARE, ...(commit ? { commit } : {}) };

  let named: Promise<Asker> | undefined;
  const as = () => (named ??= asker(ctx));
  const urls = [...plans.keys()].filter((u) => plans.get(u)!.pairs.size);
  const answers = await fours(
    urls.map((url) => async () => {
      const got = new Map<string, Compared>();
      try {
        const pairs = [...plans.get(url)!.pairs.values()];
        for (let i = 0; i < pairs.length; i += PAIRS) {
          const out = (await def.run(def.input.parse({ repo: url, pairs: pairs.slice(i, i + PAIRS), limit, timeoutMs: 90_000 }), ctx)) as { pairs: Compared[] };
          for (const p of out.pairs) got.set(pairKey(p.base, p.head), p);
        }
        return got;
      } catch (e) {
        return new Error(remoteProblem(url, e instanceof Error ? e.message : String(e), await as()));
      }
    }),
  );
  const answerOf = new Map(urls.map((u, i) => [u, answers[i]!]));

  for (const [url, plan] of plans) {
    const got = answerOf.get(url);
    const pair = (key: string): Compared | { problem: string } => (got instanceof Error ? { problem: got.message } : (got?.get(key) ?? { problem: "git/compare gave no answer for it" }));
    for (const { cell, waiting, only, same, has } of plan.takes) {
      if (same) Object.assign(cell, { waiting: { count: 0, changes: [] }, only: { count: 0, changes: [] } });
      else if (waiting && only) {
        const w = pair(waiting);
        const o = pair(only);
        const problem = w.problem ?? o.problem;
        if (problem) cell.problem ??= problem;
        else Object.assign(cell, { waiting: between(w as Compared, limit), only: between(o as Compared, limit) });
      }
      // A commit the remote lacks is said once, as `commit.problem`; a cell
      // the remote lacks said so with its own comparison.
      if (has) {
        const h = pair(has);
        if (!h.problem) cell.has = (h as Compared).aheadCount === 0;
      }
    }
  }
  if (commit && branchKey) {
    const got = answerOf.get(commit.repository);
    const b = got instanceof Error ? { problem: got.message } : got?.get(branchKey);
    if (b && !b.problem) Object.assign(commit, { has: (b as Compared).aheadCount === 0 });
    else if (b?.problem) Object.assign(commit, { problem: b.problem });
  }
  return { workspaces, ...(commit ? { commit } : {}) };
}

/** The box's environments as a reader is given them, each with the
 *  workspaces that use it, and no node ids. */
export function environmentsView(list: List) {
  return list.environments.map(({ ref_id: _ref, ...e }) => ({ ...e, workspaces: list.workspaces.filter((w) => w.environments.includes(e.name)).map((w) => w.name) }));
}

// ── changing them ─────────────────────────────────────────────────────────

/** The most environments the box keeps. */
export const MOST_ENVIRONMENTS = 20;

export interface EnvChange {
  name: unknown;
  /** The workspace it is added to, or taken out of. */
  workspace?: unknown;
  /** Each kept when undefined, cleared when "" or null. */
  tag?: unknown;
  branch?: unknown;
  prerelease?: unknown;
  order?: unknown;
  /** Take it out of `workspace`; one no workspace uses is deleted. */
  remove?: boolean;
}

/**
 * Add an environment to a workspace (made when the box has none of that
 * name), change it for every workspace that uses it, or take it out of a
 * workspace. One no workspace uses any more is deleted, as a repository
 * leaves the box with its last workspace.
 */
export async function changeEnvironment(ctx: Ctx, c: EnvChange) {
  const name = environmentName(c.name);
  const tag = tagOf(c.tag);
  const branch = branchOf(c.branch);
  if (c.prerelease !== undefined && c.prerelease !== null && typeof c.prerelease !== "boolean") throw new Error("prerelease is true or false");
  const prerelease = c.prerelease === undefined ? undefined : c.prerelease === true;
  if (c.order !== undefined && c.order !== null && !(Number.isInteger(c.order) && (c.order as number) >= 0 && (c.order as number) <= 1000)) throw new Error("an environment's order is a whole number from 0 to 1000");
  const order = c.order === undefined ? undefined : c.order === null ? null : (c.order as number);

  const list = await readList(ctx);
  const env = list.environments.find((e) => e.name === name);
  const wsName = c.workspace === undefined ? undefined : workspaceName(c.workspace);
  const ws = wsName === undefined ? undefined : list.workspaces.find((w) => w.name === wsName);
  if (wsName !== undefined && !ws) throw new Error(`there is no workspace ${wsName}`);
  const usedBy = (skip?: string) => list.workspaces.filter((w) => w.ref_id !== skip && w.environments.includes(name)).map((w) => w.name);

  if (c.remove) {
    if (!ws) throw new Error(`say which workspace to take ${name} out of`);
    if (!env || !ws.environments.includes(name)) throw new Error(`${ws.name} does not use ${name}`);
    await graph(ctx, "delete-edge", { source_ref_id: ws.ref_id, edge_type: DEPLOYS_TO, target_ref_id: env.ref_id });
    const still = usedBy(ws.ref_id);
    if (!still.length) await graph(ctx, "delete-node", { ref_id: env.ref_id, reason: `taken out of ${ws.name}, the last workspace that used it` });
    return { environment: name, created: false, workspaces: still, ...(still.length ? {} : { deleted: true }) };
  }

  const set: Record<string, unknown> = {};
  const clear: string[] = [];
  for (const [k, v] of [["tag", tag], ["branch", branch], ["order", order]] as const) {
    if (v === null) clear.push(k);
    else if (v !== undefined) set[k] = v;
  }
  if (prerelease === true) set["prerelease"] = true;
  else if (prerelease === false) clear.push("prerelease");

  let ref = env?.ref_id;
  if (!ref) {
    if (!ws) throw new Error(`there is no environment ${name}: add it to a workspace to make it`);
    if (list.environments.length >= MOST_ENVIRONMENTS) throw new Error(`the box has ${MOST_ENVIRONMENTS} environments, the most it keeps`);
    if (set["order"] === undefined) set["order"] = Math.max(-1, ...list.environments.map((e) => e.order ?? -1)) + 1;
    const made = await graph<{ status: string; ref_id: string; messages?: string[] }>(ctx, "create-node", { node_type: ENVIRONMENT, node_data: { name, ...set } });
    if (made.status === "Warning") {
      const other = list.environments.find((e) => e.ref_id === made.ref_id);
      throw new Error(`"${name}" can't be an environment beside "${other?.name ?? "another"}": strut's graph keys the two names alike (its keys drop punctuation and case)`);
    }
    ref = made.ref_id;
    // One deleted before comes back as new: only what this change says.
    if (made.messages?.some((m) => /restored/i.test(m))) {
      const stale = ["tag", "branch", "prerelease"].filter((k) => !(k in set));
      if (stale.length) await graph(ctx, "edit-node", { ref_id: ref, properties_to_be_deleted: stale }).catch(() => undefined);
      await graph(ctx, "edit-node", { ref_id: ref, node_data: { name, ...set } });
    }
  } else if (Object.keys(set).length || clear.length) {
    await graph(ctx, "edit-node", { ref_id: ref, ...(Object.keys(set).length ? { node_data: set } : {}), ...(clear.length ? { properties_to_be_deleted: clear } : {}) });
  }
  if (ws && !ws.environments.includes(name)) await graph(ctx, "create-triplet", { source_ref_id: ws.ref_id, target_ref_id: ref, edge_type: DEPLOYS_TO });
  const workspaces = [...new Set([...usedBy(), ...(ws ? [ws.name] : [])])].sort();
  return { environment: name, created: !env, workspaces };
}

/** A promote workflow's name as a change gives it: undefined keeps it, ""
 *  or null clears it. On GitHub a workflow's file name or its id. */
export const promoteOf = (raw: unknown) => field(raw, (s) => /^[A-Za-z0-9_][A-Za-z0-9._/-]{0,199}$/.test(s) && !s.includes(".."), "a promote workflow's file name, such as promote.yml");

/** Say how a repository ships: as an image (its address), as a branch, by
 *  releases, or not at all (`none`); and, for an image or releases, what
 *  its CI runs to promote it (`promote`: undefined keeps it, "" clears it).
 *  A branch needs none: Promote moves it. */
export async function setShips(ctx: Ctx, url: unknown, ships: Ships | "none", image?: unknown, promote?: unknown) {
  const a = address(url);
  const wf = promoteOf(promote);
  const repo = await findRepository(ctx, a.url);
  if (!repo) throw new Error(`${a.url} is not one of the box's repositories: put it in a workspace first`);
  if (wf && (ships === "branch" || ships === "none")) {
    throw new Error(ships === "branch" ? "a repository that ships as a branch needs no promote workflow: Promote moves its branch" : "a promote workflow goes with ships: image or release");
  }
  if (ships === "none") {
    const gone = (["ships", "image", "promote"] as const).filter((k) => repo[k]);
    if (gone.length) await graph(ctx, "edit-node", { ref_id: repo.ref_id, properties_to_be_deleted: [...gone] });
    return { url: a.url };
  }
  const img = ships === "image" ? imageAddress(image) : undefined;
  if (ships !== "image" && image !== undefined && image !== null && image !== "") throw new Error(`an image's address goes with ships: image, not ${ships}`);
  // What it is promoted with after this change: a branch never has one.
  const kept = ships === "branch" ? undefined : wf === undefined ? repo.promote : (wf ?? undefined);
  const gone = [...(img === undefined && repo.image ? ["image"] : []), ...(!kept && repo.promote ? ["promote"] : [])];
  await graph(ctx, "edit-node", { ref_id: repo.ref_id, node_data: { ships, ...(img ? { image: img } : {}), ...(wf ? { promote: wf } : {}) }, ...(gone.length ? { properties_to_be_deleted: gone } : {}) });
  return { url: a.url, ships, ...(img ? { image: img } : {}), ...(kept ? { promote: kept } : {}) };
}

// ── promoting ─────────────────────────────────────────────────────────────

const MOVE_BRANCH = "git/move-branch";
const DISPATCH = "github/dispatch-workflow";

/** What a promote did: the commit the environment ran (`from`) and the one
 *  it goes to (`to`); for a branch, the branch moved; for an image or
 *  releases, the workflow run it started. */
export interface Promoted {
  repository: string;
  environment: string;
  from: string;
  to: string;
  /** Sent in place of `to`: the version the environment on the left shows. */
  version?: string;
  branch?: string;
  workflow?: string;
  /** The workflow run's page. */
  url?: string;
  runId?: number;
}

/**
 * Promote one repository in one environment to what the environment on its
 * left runs (the first: the head of the repository's default branch), as
 * the run's person (PLAN.md §4). The caller holds it to an admin
 * (`promoteRefusal`).
 *
 * What is on its left is read from the workspaces that hold the repository
 * and use the environment: the environment before it in each. They agree
 * on a box where every workspace uses the same environments; where they
 * don't (one goes straight from the default branch to prod, another through
 * staging), Promote is refused and names them, so it never moves to
 * something other than what a card listed.
 *
 * - A repository that ships as a branch has the environment's branch moved
 *   by strut's `git/move-branch`, only from the commit its cell read, and
 *   not while the environment has commits only it has: moving would drop
 *   them.
 * - One that ships as an image or by releases runs its `promote` workflow
 *   on its default branch through strut's `github/dispatch-workflow`,
 *   given `version` when the cell on the left shows one, else `commit`, and
 *   for an image the environment's tag as `channel` (§1, the rule). Never
 *   an image's first environment: its tag (`latest`) moves on each publish.
 */
export async function promoteEnvironment(ctx: Ctx, cfg: { repository: unknown; environment: unknown }): Promise<Promoted> {
  const url = address(cfg.repository).url;
  const environment = environmentName(cfg.environment);
  const list = await readList(ctx);
  const repo = list.repositories.find((r) => r.url === url);
  if (!repo) throw new Error(`${url} is not one of the box's repositories`);
  const spaces = list.workspaces.filter((w) => w.repositories.includes(url) && w.environments.includes(environment));
  if (!spaces.length) throw new Error(`no workspace with ${repo.name} in it uses ${environment}`);
  // The environment before it in each of them ("": the default branch).
  const lefts = new Map<string, string[]>();
  for (const w of spaces) {
    const l = w.environments[w.environments.indexOf(environment) - 1] ?? "";
    lefts.set(l, [...(lefts.get(l) ?? []), w.name]);
  }
  if (lefts.size > 1) {
    const said = [...lefts].map(([l, names]) => `${l || "its default branch"} in ${names.join(", ")}`).join("; ");
    throw new Error(`${repo.name}'s workspaces disagree on what comes before ${environment} (${said}), so Promote can't tell what to move it to: use the same environments in each`);
  }
  const ws = spaces[0]!;
  if (!repo.ships) throw new Error(`${repo.name} is not shipped: say how it ships first`);
  // An image's first environment runs the tag each publish moves (latest):
  // nothing to promote, and its workflow would be handed that tag.
  if (repo.ships === "image" && lefts.has("")) throw new Error(`${environment} is ${repo.name}'s first environment: its image tag moves when the image is published, not by Promote`);
  const branch = repo.ships === "branch";
  if (!branch && !repo.promote) throw new Error(`${repo.name} has no promote workflow: name one in its settings, one that takes commit or version, and channel`);
  if (!branch && new URL(url).hostname !== "github.com") throw new Error(`${repo.name} is on ${new URL(url).host}, and a promote workflow is started on GitHub alone for now`);
  const step = ctx.registry?.[branch ? MOVE_BRANCH : DISPATCH];
  if (!step) throw new Error(`this strut can't promote ${repo.name}: that needs strut's ${branch ? `${MOVE_BRANCH} step (stakwork/strut#1121)` : `${DISPATCH} on an admin's click (stakwork/strut#1119)`}`);
  const env = list.environments.find((e) => e.name === environment)!;

  const read = await readCells(ctx, list, [ws], url);
  const cell = read.find((c) => c.environment === environment);
  if (!cell?.commit) throw new Error(cell?.problem ?? `${repo.name} in ${environment} can't be read`);
  const leftName = [...lefts.keys()][0] || undefined;
  let to: string;
  let version: string | undefined;
  let ref = repo.branch;
  if (leftName === undefined) {
    const remote = await askRemote(ctx, url);
    to = remote.head;
    ref = remote.branch;
  } else {
    const left = read.find((c) => c.environment === leftName);
    if (!left?.commit) throw new Error(`${repo.name} in ${leftName} can't be read${left?.problem ? `: ${left.problem}` : ""}`);
    to = left.commit;
    version = left.version;
  }
  if (to === cell.commit) throw new Error(`${repo.name} in ${environment} already runs what ${leftName ?? ref ?? "its default branch"} runs: nothing waits for it`);
  const done = { repository: url, environment, from: cell.commit, to };

  if (branch) {
    const compared = await compareCells(ctx, list, [ws], read, { repository: url });
    if (compared.problem) throw new Error(compared.problem);
    const only = compared.workspaces[0]?.cells.find((c) => c.environment === environment);
    if (!only?.only) throw new Error(only?.problem ?? `what is only on ${environment} could not be read`);
    if (only.only.count) throw new Error(`${only.only.count} only on ${environment}: merge ${only.only.count === 1 ? "it" : "them"} into ${repo.branch ?? "the default branch"} first, or ${only.only.count === 1 ? "it goes" : "they go"}`);
    await step.run(step.input.parse({ repo: url, branch: env.branch, from: cell.commit, to }), ctx);
    return { ...done, branch: env.branch! };
  }

  const inputs: Record<string, string> = version ? { version } : { commit: to };
  if (repo.ships === "image" && env.tag) inputs["channel"] = env.tag;
  ref ??= (await askRemote(ctx, url)).branch;
  const run = (await step.run(step.input.parse({ repo: url, workflow: repo.promote, ref, inputs }), ctx)) as { url: string; runId?: number };
  return { ...done, ...(version ? { version } : {}), workflow: repo.promote!, url: run.url, ...(run.runId !== undefined ? { runId: run.runId } : {}) };
}

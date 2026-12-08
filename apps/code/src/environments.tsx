// A workspace's environments, on its card: its repositories down, its
// environments across, each cell what that environment reads and what waits
// for it, read live (`stadeum/code/environments`). Pressing a count lists
// what waits, and for an admin Promote (`stadeum/code/promote`), after which
// the list stays as what went. Changed with `stadeum/code/environment`, as
// the viewer, behind Edit environments; a repository's name opens its
// settings (./repository.tsx).
import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useHost, useStrutClient } from "@strut/kit";
import { ChevronDown, MoreHorizontal, Plus, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ago, commitLink, countOf, envDetail, notes, promotes, shipsLabel, summary, table, versionOf, type Between, type BoxEnv, type EnvRead, type Row, type Slot } from "./cells";

const ENVIRONMENTS = "stadeum/code/environments";
const ENVIRONMENT = "stadeum/code/environment";
const PROMOTE = "stadeum/code/promote";
/** The most changes a list shows: the step's own most. */
const LISTED = 200;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^(step_run: |Error: )+/, "");

/** A workspace's environments, read live while it uses one (or Add
 *  environment is open): one read, shared by its card's top line and table. */
function useEnvironments(workspace: string, enabled: boolean, uses: boolean) {
  const client = useStrutClient();
  return useQuery({
    queryKey: ["code", "environments", workspace],
    queryFn: () => client.run<EnvRead>(ENVIRONMENTS, { workspace, limit: LISTED }),
    enabled,
    staleTime: 30_000,
    refetchInterval: uses ? 60_000 : false,
  });
}

/** Text onto the clipboard. A framed page may be denied the clipboard API
 *  (its frame's `allow` decides), so a selected textarea and `copy` is the
 *  fallback, which a click allows. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.className = "fixed opacity-0";
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

/** The card's top line, beside the workspace's name: what waits for each
 *  environment, and, on the Environments tab, Edit environments for a viewer
 *  who may change them. */
export function Waiting(props: { workspace: string; may: boolean; busy: boolean; editing: boolean; showEdit: boolean; onEdit: () => void }) {
  const { workspace, may, busy, editing, showEdit, onEdit } = props;
  const read = useEnvironments(workspace, true, true);
  const { environments, rows } = table(read.data, workspace);
  const said = summary(environments, rows);
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      {said && <span className="text-sm font-medium">{said}</span>}
      {may && showEdit && (
        <Button variant="link" size="sm" className="h-auto p-0 text-foreground underline" disabled={busy} onClick={onEdit}>
          {editing ? "Done" : "Edit environments"}
        </Button>
      )}
    </div>
  );
}

/** A repository as the workspace's card knows it. */
export interface Repository {
  url: string;
  name: string;
  branch?: string;
  checked?: string;
  problem?: string;
}

type Open = { kind: "add" } | { kind: "edit"; env: BoxEnv } | { kind: "take"; env: BoxEnv };
type Listed = { url: string; environment: string; only: boolean };
/** A cell promoted from here: the commit it goes to, what waited for it
 *  (the notes of what went), when, and the workflow's run for an image. */
type Promoted = { url: string; environment: string; to: string; list: Between; at: string; run?: string };

export function Environments(props: {
  workspace: string;
  /** The environments it uses, by name, in their order: none shows Add environment alone. */
  uses: string[];
  repositories: Repository[];
  may: boolean;
  /** An admin here: Promote shows in a list of what waits. */
  admin: boolean;
  busy: boolean;
  now: number;
  editing: boolean;
  act: (change: () => Promise<unknown>) => Promise<boolean>;
  /** Take a repository out of the workspace. */
  takeOut?: (url: string) => void;
  /** Open a repository's settings. */
  settings?: (url: string) => void;
}) {
  const { workspace, uses, repositories, may, admin, busy, now, editing, act, takeOut, settings } = props;
  const client = useStrutClient();
  const host = useHost();
  const [open, setOpen] = useState<Open>();
  const [listed, setListed] = useState<Listed>();
  const [promoted, setPromoted] = useState<Promoted>();
  /** The cell being promoted, and why the last press failed. */
  const [pressing, setPressing] = useState(false);
  const [refused, setRefused] = useState<string>();
  const read = useEnvironments(workspace, uses.length > 0 || open?.kind === "add", uses.length > 0);
  const close = () => setOpen(undefined);
  const done = async (change: () => Promise<unknown>) => {
    if (await act(change)) close();
  };
  const addDialog = open?.kind === "add" && <EnvironmentDialog workspace={workspace} box={read.data?.environments ?? []} busy={busy} onClose={close} onSave={(config) => done(() => client.run(ENVIRONMENT, { ...config, workspace }))} />;

  if (!uses.length) {
    return may ? (
      <div className="pt-2">
        <Button variant="link" size="sm" className="h-auto gap-1 p-0 text-muted-foreground" disabled={busy} onClick={() => setOpen({ kind: "add" })}>
          <Plus className="size-3.5" />
          Add environment
        </Button>
        {addDialog}
      </div>
    ) : null;
  }

  // Until the first read, the workspace's repositories with nothing read yet.
  const t = table(read.data, workspace);
  const environments: Array<Pick<BoxEnv, "name"> & Partial<BoxEnv>> = read.data ? t.environments : uses.map((name) => ({ name }));
  const rows: Row[] = read.data ? t.rows : repositories.map((r) => ({ url: r.url, name: r.name, cells: uses.map((environment) => ({ environment, reads: "" })) }));
  const byUrl = new Map(repositories.map((r) => [r.url, r]));
  // The last column takes the width the others leave, and a row's × while editing.
  const columns = environments.length + 2;
  const toggle = (l: Listed) => {
    setPromoted(undefined);
    setRefused(undefined);
    setListed((was) => (was && was.url === l.url && was.environment === l.environment && was.only === l.only ? undefined : l));
  };
  const promote = async (url: string, environment: string, list: Between) => {
    setPressing(true);
    setRefused(undefined);
    try {
      const out = await client.run<{ to: string; url?: string }>(PROMOTE, { repository: url, environment });
      setListed(undefined);
      setPromoted({ url, environment, to: out.to, list, at: new Date().toISOString(), ...(out.url ? { run: out.url } : {}) });
      void read.refetch();
    } catch (e) {
      setRefused(message(e));
    } finally {
      setPressing(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      {read.error && <p className="text-xs text-destructive">{message(read.error)}</p>}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-44 text-xs font-normal text-muted-foreground">Repository</TableHead>
            {environments.map((e) => (
              <TableHead key={e.name} className="w-64 text-xs font-normal text-muted-foreground">
                <div className="flex items-center gap-1">
                  {e.name}
                  {editing && may && "workspaces" in e && e.workspaces && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-6" aria-label={`Change ${e.name}`} disabled={busy}>
                          <MoreHorizontal className="size-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuItem onSelect={() => setOpen({ kind: "edit", env: e as BoxEnv })}>Edit…</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setOpen({ kind: "take", env: e as BoxEnv })}>Take out of {workspace}…</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </TableHead>
            ))}
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const info = byUrl.get(r.url);
            const shown = listed?.url === r.url ? r.cells.find((s) => s.environment === listed.environment) : undefined;
            const list = shown && (listed!.only ? shown.cell?.only : shown.cell?.waiting);
            const went = promoted?.url === r.url ? r.cells.find((s) => s.environment === promoted.environment) : undefined;
            const arrived = !!went && went.cell?.commit === promoted!.to;
            return (
              <Fragment key={r.url}>
                <TableRow className="hover:bg-transparent has-aria-expanded:bg-transparent">
                  <TableCell className="py-3 align-top">
                    <span className="flex flex-col items-start gap-0.5">
                      {may && settings ? (
                        <button type="button" className="font-mono font-semibold hover:underline" disabled={busy} title={[r.url, info?.branch ? `default branch ${info.branch}` : ""].filter(Boolean).join("\n")} onClick={() => settings(r.url)}>
                          {r.name}
                        </button>
                      ) : (
                        <span className="font-mono font-semibold" title={[r.url, info?.branch ? `default branch ${info.branch}` : ""].filter(Boolean).join("\n")}>
                          {r.name}
                        </span>
                      )}
                      {info?.problem && (
                        <span className="line-clamp-2 max-w-44 text-xs whitespace-normal text-destructive" title={info.problem}>
                          {info.problem}
                        </span>
                      )}
                      {editing && may && settings && (
                        <button type="button" className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground" disabled={busy} title={r.image} onClick={() => settings(r.url)}>
                          {r.ships ? `Ships as ${shipsLabel(r.ships).toLowerCase()}` : "Not shipped"}
                        </button>
                      )}
                    </span>
                  </TableCell>
                  {r.ships || !read.data ? (
                    r.cells.map((s) => (
                      <TableCell key={s.environment} className="py-3 align-top">
                        <Place slot={s} row={r} now={now} listed={listed?.url === r.url && listed.environment === s.environment ? listed : undefined} onList={(only) => toggle({ url: r.url, environment: s.environment, only })} />
                      </TableCell>
                    ))
                  ) : (
                    <TableCell colSpan={environments.length} className="py-3 align-top text-muted-foreground">
                      {editing && may && settings ? (
                        <button type="button" className="underline underline-offset-2 hover:text-foreground" disabled={busy} onClick={() => settings(r.url)}>
                          Not shipped
                        </button>
                      ) : (
                        "Not shipped"
                      )}
                    </TableCell>
                  )}
                  <TableCell className="py-2 text-right align-top">
                    {editing && takeOut && repositories.length > 1 && (
                      <Button variant="ghost" size="icon" aria-label={`Take ${r.name} out of ${workspace}`} title={`Take it out of ${workspace}`} disabled={busy} onClick={() => takeOut(r.url)}>
                        <X className="size-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
                {went && promoted ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={columns} className="px-0 pt-0 pb-3 whitespace-normal">
                      <List
                        title={arrived ? `Went to ${went.environment} ${ago(promoted.at, now)}` : `Waiting for ${went.environment}`}
                        move={went.left && went.reads ? `${went.left} → ${went.reads}` : undefined}
                        list={promoted.list}
                        now={now}
                        action={
                          arrived ? undefined : (
                            <>
                              {promoted.run && (
                                <Button variant="link" size="sm" onClick={() => void host.openLink(promoted.run!)}>
                                  The run
                                </Button>
                              )}
                              <Button size="sm" disabled>
                                Promoting…
                              </Button>
                            </>
                          )
                        }
                        open={(commit) => void host.openLink(commitLink(r.url, commit))}
                        onClose={() => setPromoted(undefined)}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  shown &&
                  list && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={columns} className="px-0 pt-0 pb-3 whitespace-normal">
                        <List
                          title={listed!.only ? `Only on ${shown.environment}` : `Waiting for ${shown.environment}`}
                          move={!listed!.only && shown.left && shown.reads ? `${shown.left} → ${shown.reads}` : undefined}
                          list={list}
                          now={now}
                          action={
                            admin && promotes(r, shown.environment) && !listed!.only && list.count > 0 ? (
                              <Button size="sm" disabled={busy || pressing} onClick={() => void promote(r.url, shown.environment, list)}>
                                {pressing ? "Promoting…" : `Promote to ${shown.environment}`}
                              </Button>
                            ) : undefined
                          }
                          refused={refused}
                          open={(commit) => void host.openLink(commitLink(r.url, commit))}
                          onClose={() => setListed(undefined)}
                        />
                      </TableCell>
                    </TableRow>
                  )
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
      {read.data?.problem && <p className="text-xs text-muted-foreground">{read.data.problem}</p>}
      {editing && may && (
        <Button variant="link" size="sm" className="h-auto w-fit gap-1 p-0" disabled={busy} onClick={() => setOpen({ kind: "add" })}>
          <Plus className="size-3.5" />
          Add environment
        </Button>
      )}

      {addDialog}
      {open?.kind === "edit" && <EnvironmentDialog workspace={workspace} env={open.env} box={read.data?.environments ?? []} busy={busy} onClose={close} onSave={(config) => done(() => client.run(ENVIRONMENT, config))} />}
      {open?.kind === "take" && (
        <AlertDialog open onOpenChange={(o) => !o && close()}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Take {open.env.name} out of {workspace}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {open.env.workspaces.filter((n) => n !== workspace).length
                  ? `It stays in ${open.env.workspaces.filter((n) => n !== workspace).join(", ")}.`
                  : "No other workspace uses it, so it goes."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const name = open.env.name;
                  close();
                  void act(() => client.run(ENVIRONMENT, { name, workspace, remove: true }));
                }}
              >
                Take it out
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

/** A count to press, in a rounded pill: "5 waiting", "1 only on prod". */
function Count(props: { label: string; open: boolean; warm: boolean; onClick: () => void }) {
  const tint = props.warm ? "border-warning/30 bg-warning/10 text-warning hover:bg-warning/15" : "border-border bg-muted text-foreground hover:bg-accent";
  return (
    <button type="button" aria-expanded={props.open} onClick={props.onClick} className={`inline-flex h-6 w-fit items-center gap-1 rounded-full border px-2.5 text-xs font-medium ${tint}`}>
      {props.label}
      <ChevronDown className={`size-3 transition-transform ${props.open ? "rotate-180" : ""}`} />
    </button>
  );
}

/** One cell: what it reads, then where it stands against the cell on its left. */
function Place(props: { slot: Slot; row: Row; now: number; listed?: Listed; onList: (only: boolean) => void }) {
  const { slot, row, listed, onList } = props;
  const c = slot.cell;
  const version = versionOf(row.ships, c);
  const waits = c?.waiting?.count ?? 0;
  const only = c?.only?.count ?? 0;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="font-mono" title={[c?.address, c?.commit].filter(Boolean).join("\n") || undefined}>
        {slot.reads || (c ? "" : "…")}
        {version && <span className="text-muted-foreground"> {version}</span>}
      </span>
      {!c ? null : c.problem && !c.waiting ? (
        <span className="line-clamp-2 max-w-64 text-xs whitespace-normal text-destructive" title={c.problem}>
          {c.problem}
        </span>
      ) : !c.waiting ? null : waits || only ? (
        <span className="flex flex-wrap gap-1">
          {waits > 0 && <Count label={`${waits} waiting`} warm open={!!listed && !listed.only} onClick={() => onList(false)} />}
          {only > 0 && <Count label={`${only} only on ${slot.environment}`} warm={false} open={!!listed?.only} onClick={() => onList(true)} />}
        </span>
      ) : (
        <span className="text-muted-foreground">Up to date</span>
      )}
    </span>
  );
}

/** What waits for a cell, or is only on it, under its row: a line for each,
 *  each opening its commit on its forge, Copy as notes, and an admin's
 *  Promote (`action`) with why it was refused. */
function List(props: { title: string; move?: string; list: Between; now: number; action?: ReactNode; refused?: string; open: (commit: string) => void; onClose: () => void }) {
  const { title, move, list, now, action, refused, open, onClose } = props;
  const [copied, setCopied] = useState<boolean>();
  const more = list.count - list.changes.length;
  return (
    <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 px-4 pt-2 pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-semibold">{title}</span>
          <span className="text-muted-foreground">{countOf(list)}</span>
          {move && <span className="font-mono text-muted-foreground">{move}</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => void copyText(notes(list)).then(setCopied)}>
            {copied === undefined ? "Copy as notes" : copied ? "Copied" : "Can't copy here"}
          </Button>
          {action}
          <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>
      </div>
      {refused && <p className="text-xs whitespace-normal text-destructive">{refused}</p>}
      <ul className="flex flex-col">
        {list.changes.map((c) => (
          <li key={c.commit} className="border-t">
            <button type="button" className="flex w-full items-baseline gap-3 py-2 text-left hover:underline" title={c.commit} onClick={() => open(c.commit)}>
              <span className="w-14 shrink-0 font-mono text-muted-foreground">{c.number !== undefined ? `#${c.number}` : ""}</span>
              <span className="min-w-0 flex-1">{c.title}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{ago(c.date, now)}</span>
            </button>
          </li>
        ))}
        {more > 0 && <li className="border-t py-2 text-muted-foreground">and {more} more</li>}
      </ul>
    </div>
  );
}

/** Add an environment to a workspace (one of the box's, or a new one), or
 *  edit one for every workspace that uses it. */
function EnvironmentDialog(props: { workspace: string; env?: BoxEnv; box: BoxEnv[]; busy: boolean; onClose: () => void; onSave: (config: Record<string, unknown>) => Promise<void> }) {
  const { workspace, env, box, busy, onClose, onSave } = props;
  const others = box.filter((e) => !e.workspaces.includes(workspace));
  const [pick, setPick] = useState(env ? env.name : "");
  const existing = !env && pick ? others.find((e) => e.name === pick) : undefined;
  const [name, setName] = useState("");
  const [tag, setTag] = useState(env?.tag ?? "");
  const [branch, setBranch] = useState(env?.branch ?? "");
  const [pre, setPre] = useState(env?.prerelease === true);
  const shared = env ? env.workspaces.filter((n) => n !== workspace) : [];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (existing) return void onSave({ name: existing.name });
    const fields = { tag: tag.trim(), branch: branch.trim(), prerelease: pre };
    void onSave(env ? { name: env.name, ...fields } : { name: name.trim(), ...fields });
  };
  const ready = env || existing || name.trim();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{env ? `Edit ${env.name}` : `Add an environment to ${workspace}`}</DialogTitle>
            <DialogDescription>{env ? (shared.length ? `Also changes it for ${shared.join(", ")}.` : "Where your code runs") : "Where your code runs"}</DialogDescription>
          </DialogHeader>
          {!env && others.length > 0 && (
            <NativeSelect value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Which environment">
              <NativeSelectOption value="">New environment</NativeSelectOption>
              {others.map((e) => (
                <NativeSelectOption key={e.name} value={e.name}>
                  {e.name}
                  {envDetail(e) ? ` (${envDetail(e)})` : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          {!existing && (
            <>
              {!env && (
                <div className="flex flex-col gap-1">
                  <Label htmlFor="env-name">Name</Label>
                  <Input id="env-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="staging" autoFocus />
                </div>
              )}
              <div className="flex flex-col gap-1">
                <Label htmlFor="env-tag">Image tag</Label>
                <Input id="env-tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="latest" />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="env-branch">Branch</Label>
                <Input id="env-branch" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="main" />
              </div>
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox checked={pre} onCheckedChange={(v) => setPre(v === true)} />
                Pre-releases
              </Label>
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !ready}>
              {busy ? "Working…" : env ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

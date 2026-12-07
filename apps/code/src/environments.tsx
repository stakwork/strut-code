// A workspace's environments, on its card: its repositories down, its
// environments across, each cell what that environment runs, read live
// (`stadeum/code/environments`). Changed with `stadeum/code/environment`
// and `stadeum/code/ships`, as the viewer, when they may change workspaces.
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useHost, useStrutClient } from "@strut/kit";
import { MoreHorizontal, Plus } from "lucide-react";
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
import { commitLink, envDetail, shipsLabel, shortOf, since, table, type BoxEnv, type EnvRead, type Row, type Ships } from "./cells";

const ENVIRONMENTS = "stadeum/code/environments";
const ENVIRONMENT = "stadeum/code/environment";
const SHIPS = "stadeum/code/ships";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^(step_run: |Error: )+/, "");

type Open = { kind: "add" } | { kind: "edit"; env: BoxEnv } | { kind: "take"; env: BoxEnv } | { kind: "ships"; row: Row };

export function Environments(props: { workspace: string; uses: boolean; may: boolean; busy: boolean; now: number; act: (change: () => Promise<unknown>) => Promise<boolean> }) {
  const { workspace, uses, may, busy, now, act } = props;
  const client = useStrutClient();
  const host = useHost();
  const [open, setOpen] = useState<Open>();
  // Read while the workspace uses an environment, or Add environment is open.
  const read = useQuery({
    queryKey: ["code", "environments", workspace],
    queryFn: () => client.run<EnvRead>(ENVIRONMENTS, { workspace }),
    enabled: uses || open?.kind === "add",
    staleTime: 30_000,
    refetchInterval: uses ? 60_000 : false,
  });
  const { environments, rows } = table(read.data, workspace);
  const close = () => setOpen(undefined);
  const done = async (change: () => Promise<unknown>) => {
    if (await act(change)) close();
  };

  if (!uses) {
    return may ? (
      <div className="pt-2">
        <Button variant="link" size="sm" className="h-auto gap-1 p-0 text-muted-foreground" disabled={busy} onClick={() => setOpen({ kind: "add" })}>
          <Plus className="size-3.5" />
          Add environment
        </Button>
        {open?.kind === "add" && <EnvironmentDialog workspace={workspace} box={read.data?.environments ?? []} busy={busy} onClose={close} onSave={(config) => done(() => client.run(ENVIRONMENT, { ...config, workspace }))} />}
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-col gap-1 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">Environments</span>
        {may && (
          <Button variant="link" size="sm" className="h-auto gap-1 p-0" disabled={busy} onClick={() => setOpen({ kind: "add" })}>
            <Plus className="size-3.5" />
            Add environment
          </Button>
        )}
      </div>
      {read.error && <p className="text-xs text-destructive">{message(read.error)}</p>}
      {read.isLoading && <p className="text-xs text-muted-foreground">Reading what each runs…</p>}
      {read.data && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead />
              {environments.map((e) => (
                <TableHead key={e.name}>
                  <div className="flex items-center gap-1">
                    <span className="flex flex-col leading-tight">
                      <span>{e.name}</span>
                      <span className="font-mono text-xs font-normal text-muted-foreground">{envDetail(e)}</span>
                    </span>
                    {may && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-6" aria-label={`Change ${e.name}`} disabled={busy}>
                            <MoreHorizontal className="size-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          <DropdownMenuItem onSelect={() => setOpen({ kind: "edit", env: e })}>Edit…</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setOpen({ kind: "take", env: e })}>Take out of {workspace}…</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.url}>
                <TableCell>
                  <span className="flex flex-col leading-tight">
                    <span className="font-medium">{r.name}</span>
                    {may ? (
                      <button type="button" className="w-fit text-left text-xs text-muted-foreground hover:underline" disabled={busy} title={r.image} onClick={() => setOpen({ kind: "ships", row: r })}>
                        {shipsLabel(r.ships)}
                      </button>
                    ) : (
                      <span className="text-xs text-muted-foreground" title={r.image}>
                        {shipsLabel(r.ships)}
                      </span>
                    )}
                  </span>
                </TableCell>
                {r.cells.map(({ environment, cell, same }) => (
                  <TableCell key={environment} className="align-top">
                    {!r.ships ? null : !cell ? (
                      <span className="text-xs text-muted-foreground">…</span>
                    ) : cell.problem && !cell.commit ? (
                      <span className="line-clamp-2 max-w-48 text-xs whitespace-normal text-destructive" title={cell.problem}>
                        {cell.problem}
                      </span>
                    ) : same ? (
                      <span className="text-xs text-muted-foreground" title={cell.commit}>
                        same
                      </span>
                    ) : (
                      <span className="flex flex-col leading-tight">
                        <button type="button" className="w-fit font-mono text-xs hover:underline" title={`${cell.address ?? ""}\n${cell.commit ?? ""}`.trim()} onClick={() => cell.commit && void host.openLink(commitLink(r.url, cell.commit))}>
                          {shortOf(cell)}
                        </button>
                        {cell.built && <span className="text-xs text-muted-foreground">{since(cell.built, now)}</span>}
                        {cell.problem && (
                          <span className="text-xs text-destructive" title={cell.problem}>
                            no commit
                          </span>
                        )}
                      </span>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {open?.kind === "add" && <EnvironmentDialog workspace={workspace} box={read.data?.environments ?? []} busy={busy} onClose={close} onSave={(config) => done(() => client.run(ENVIRONMENT, { ...config, workspace }))} />}
      {open?.kind === "edit" && <EnvironmentDialog workspace={workspace} env={open.env} box={read.data?.environments ?? []} busy={busy} onClose={close} onSave={(config) => done(() => client.run(ENVIRONMENT, config))} />}
      {open?.kind === "ships" && <ShipsDialog row={open.row} busy={busy} onClose={close} onSave={(ships, image) => done(() => client.run(SHIPS, { repository: open.row.url, ships, ...(ships === "image" ? { image } : {}) }))} />}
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

/** How a repository ships: an image (its address), its branches, its
 *  releases, or not at all. */
function ShipsDialog(props: { row: Row; busy: boolean; onClose: () => void; onSave: (ships: Ships | "none", image: string) => Promise<void> }) {
  const { row, busy, onClose, onSave } = props;
  const [ships, setShips] = useState<Ships | "none">(row.ships ?? "none");
  const [image, setImage] = useState(row.image ?? "");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSave(ships, image.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>How {row.name} ships</DialogTitle>
            <DialogDescription>What each environment runs of it</DialogDescription>
          </DialogHeader>
          <NativeSelect value={ships} onChange={(e) => setShips(e.target.value as Ships | "none")} aria-label="Ships as">
            <NativeSelectOption value="image">Image</NativeSelectOption>
            <NativeSelectOption value="branch">Branches</NativeSelectOption>
            <NativeSelectOption value="release">Releases</NativeSelectOption>
            <NativeSelectOption value="none">Not shipped</NativeSelectOption>
          </NativeSelect>
          {ships === "image" && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="ships-image">Image</Label>
              <Input id="ships-image" value={image} onChange={(e) => setImage(e.target.value)} placeholder="ghcr.io/acme/app" autoFocus />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || (ships === "image" && !image.trim())}>
              {busy ? "Working…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

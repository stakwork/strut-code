import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { appLink, useHost, useStrutClient, useToolInput } from "@strut/kit";
import { BookOpen, FileCode, FolderGit2, GitBranch, Lock, MessageSquare, MoreHorizontal, Plus, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { shipsConfig, type Ships } from "./cells";
import { chatAbout, JAMIE, lookForChat, type Found } from "./chat";
import { Environments, Waiting } from "./environments";
import { foldersOn, ordered, readFolder, shown, type Folder, type Folders } from "./files";
import { addressToAdd } from "./input";
import { RepositoryDialog, SHIPS } from "./repository";

// The package's steps, by their full names.
const LIST = "stadeum/code/repositories";
const WORKSPACE = "stadeum/code/workspace";
const RENAME = "stadeum/code/rename";
const DELETE = "stadeum/code/delete";
const DEFAULT = "stadeum/code/default-workspace";
/** Strut's Knowledge app, which opens a node by its ref_id (`node`). */
const KNOWLEDGE = "strut/knowledge";

interface Repository {
  url: string;
  name: string;
  branch?: string;
  head?: string;
  checked?: string;
  problem?: string;
  /** How it ships to an environment, its image's address when it ships as
   *  one, and what its CI runs to promote it. */
  ships?: Ships;
  image?: string;
  promote?: string;
  workspaces: string[];
}
interface Workspace {
  /** Its node: what the chat about it is about. */
  ref_id: string;
  name: string;
  repositories: string[];
  /** Its page, the Concept `<name> workspace`, once it has been baked. */
  page?: { name: string; ref_id: string };
  /** What its Set up was told: "Additional information". */
  note?: string;
  /** The environments it uses, by name: what each runs is read on its card. */
  environments?: string[];
}
interface Reach {
  url: string;
  name: string;
  private?: boolean;
  pushed?: string;
  description?: string;
}
interface List {
  repositories: Repository[];
  workspaces: Workspace[];
  reachable?: Reach[];
  hosts?: Array<{ host: string; problem?: string }>;
  reach_problem?: string;
  /** While the box has no workspace: the default, suggested, written only at Set up. */
  suggested?: { name: string; repositories: string[] };
  /** Whether this viewer may make and change workspaces: strut's app door says who they are. */
  may?: boolean;
  /** Whether this viewer is an admin here, who may promote an environment. */
  admin?: boolean;
}

/** "2 min ago", from an ISO time. */
function ago(iso: string | undefined, now: number): string {
  if (!iso) return "not checked yet";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return "checked just now";
  const m = Math.round(s / 60);
  if (m < 60) return `checked ${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `checked ${h} h ago`;
  return `checked ${Math.round(h / 24)} days ago`;
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^(step_run: |Error: )+/, "");
/** The last part of an address, for an address that is not the box's yet. */
const tail = (url: string) => url.replace(/\/+$/, "").split("/").pop()?.replace(/\.git$/i, "") ?? url;

/** The longest note Set up takes (steps/_code.ts `NOTE_MOST`). */
const NOTE_MOST = 4000;

/** Right after Set up, on its workspace's card, until its chat opens: still
 *  looking, no chat turned up, or a strut that can't look. */
type Looking = "looking" | "none" | "unsupported";

/** What a dialog is open on: the suggested workspace's Set up, a new workspace, or one to add to, rename or delete. */
type Open = { kind: "setup"; suggested: { name: string; repositories: string[] } } | { kind: "new"; address?: string } | { kind: "add"; workspace: Workspace } | { kind: "rename"; workspace: Workspace } | { kind: "delete"; workspace: Workspace } | { kind: "take"; workspace: Workspace; repository: Repository } | { kind: "files"; workspace: Workspace; folders: Folder[] } | { kind: "repository"; repository: Repository };

/** A workspace card's tabs: its repositories as a list, or what each environment runs of them. */
type View = "repositories" | "environments";

export default function App() {
  const client = useStrutClient();
  const qc = useQueryClient();
  const host = useHost();
  const input = useToolInput();
  const list = useQuery({ queryKey: ["code", "list"], queryFn: () => client.run<List>(LIST, { reachable: false }), refetchInterval: 30_000 });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Open>();
  /** The workspace whose environments are being changed, behind Edit environments. */
  const [editing, setEditing] = useState<string>();
  /** Each card's tab, by workspace: Repositories until the viewer picks another. */
  const [views, setViews] = useState<Record<string, View>>({});
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const data = list.data;
  const may = data?.may === true;
  const admin = data?.admin === true;
  // While the box has no workspace: the default one, suggested from what the
  // viewer's forges reach, and written only when they press Set up.
  const empty = !!data && !data.workspaces.length;
  const reach = useQuery({ queryKey: ["code", "reach"], queryFn: () => client.run<List>(LIST, { reachable: true }), enabled: empty && may, staleTime: 60_000 });
  const suggested = empty ? reach.data?.suggested : undefined;
  const reachName = new Map((reach.data?.reachable ?? []).map((r) => [r.url, r.name]));
  // Opened with an address: New workspace, with it filled in (./input.ts).
  const given = addressToAdd(input, may);
  useEffect(() => {
    if (given) setOpen({ kind: "new", address: given });
  }, [given]);

  /** One change, then the list again; its failure is shown, not thrown. */
  const act = async (change: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(undefined);
    try {
      await change();
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      await qc.invalidateQueries({ queryKey: ["code"] });
      setBusy(false);
    }
  };
  const close = () => setOpen(undefined);
  const done = async (change: () => Promise<unknown>) => {
    if (await act(change)) close();
  };

  // The chat about each workspace: the viewer's own, newest first (strut's
  // conversation/list { about }). None on a strut that can't say, which is
  // then asked no more.
  const run = (type: string, config: Record<string, unknown>) => client.run(type, config);
  const chats = useQueries({
    queries: (data?.workspaces ?? []).map((w) => ({
      queryKey: ["code", "chat", w.ref_id],
      queryFn: () => chatAbout(run, w.ref_id),
      staleTime: 10_000,
      retry: false,
      refetchInterval: (q: { state: { data?: Found } }) => (q.state.data && "unsupported" in q.state.data ? false : 30_000),
    })),
  });
  const chatOf = new Map((data?.workspaces ?? []).map((w, i) => [w.ref_id, chats[i]?.data]));
  // The files packages keep on each workspace's node, such as its setup
  // (strut's node/files, ./files.ts). None on a strut that can't say, which
  // is then asked no more.
  const files = useQueries({
    queries: (data?.workspaces ?? []).map((w) => ({
      queryKey: ["code", "files", w.ref_id],
      queryFn: () => foldersOn(run, w.ref_id),
      staleTime: 10_000,
      retry: false,
      refetchInterval: (q: { state: { data?: Folders } }) => (q.state.data && "unsupported" in q.state.data ? false : 60_000),
    })),
  });
  const foldersOf = new Map(
    (data?.workspaces ?? []).map((w, i) => {
      const found = files[i]?.data;
      return [w.ref_id, found && "folders" in found ? found.folders : []];
    }),
  );
  // Jamie as the page, not in the host's side panel (`open: "page"`): the
  // jump right after Set up and each card's link to its chat.
  const openChat = (session: string) => void host.openLink(appLink(JAMIE, { session }, { open: "page" }));
  const [looking, setLooking] = useState<Record<string, Looking>>({});

  /**
   * Set up, or Create: the workspace is written with the person's note, and
   * whatever sets workspaces up on this box starts a chat of theirs about
   * it. Look for that chat for a few seconds and open Jamie there; when
   * none turns up, its card says so.
   */
  const setUp = async (start: () => Promise<{ workspace: string }>) => {
    let name: string | undefined;
    if (!(await act(async () => void (name = (await start()).workspace)))) return;
    close();
    // The list was read again as the change ended: the workspace's node is in it.
    const w = qc.getQueryData<List>(["code", "list"])?.workspaces.find((x) => x.name === name);
    if (!w?.ref_id) return;
    const ref = w.ref_id;
    setLooking((l) => ({ ...l, [ref]: "looking" }));
    const found = await lookForChat(run, ref);
    if ("session" in found) {
      qc.setQueryData(["code", "chat", ref], found);
      setLooking(({ [ref]: _done, ...l }) => l);
      openChat(found.session);
    } else {
      setLooking((l) => ({ ...l, [ref]: "none" in found ? "none" : "unsupported" }));
    }
  };

  const byUrl = new Map((data?.repositories ?? []).map((r) => [r.url, r]));
  /** Repositories only in this workspace: they leave the box with it. */
  const onlyIn = (w: Workspace) => w.repositories.filter((u) => (byUrl.get(u)?.workspaces.length ?? 0) <= 1).map((u) => byUrl.get(u)?.name ?? tail(u));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-2">
        <FolderGit2 className="size-5 text-brand" />
        <h1 className="text-lg font-semibold">Code</h1>
        <span className="text-sm text-muted-foreground">workspaces: sets of repositories, set up for jobs</span>
        {may && (
          <Button size="sm" className="ml-auto" disabled={busy} onClick={() => setOpen({ kind: "new" })}>
            <Plus className="size-4" />
            New workspace
          </Button>
        )}
      </header>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="break-words">{error}</AlertDescription>
        </Alert>
      )}
      {list.error && (
        <Alert variant="destructive">
          <AlertDescription>{message(list.error)}</AlertDescription>
        </Alert>
      )}
      {list.isLoading && <p className="text-sm text-muted-foreground">Reading the workspaces…</p>}
      {data && !data.workspaces.length && !suggested && (
        <p className="text-sm text-muted-foreground">
          No workspaces yet.{may ? " Make one from the repositories you work on together." : ""}
        </p>
      )}

      {suggested && (
        <Card className="gap-2 border-dashed py-4">
          <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-2">
              <CardTitle className="font-mono text-base">{suggested.name}</CardTitle>
              <Badge variant="outline">suggested</Badge>
            </div>
            <Button size="sm" disabled={busy} onClick={() => setOpen({ kind: "setup", suggested })}>
              Set up
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 px-4">
            <p className="text-sm">{suggested.repositories.map((u) => reachName.get(u) ?? tail(u)).join(" · ")}</p>
            <p className="text-xs text-muted-foreground">
              The repositories your accounts reach that were picked for the box, or the five pushed to most recently. Nothing is made until you press Set up; then Jamie sets it up and bakes it, as you, in a chat of yours that opens here.
            </p>
          </CardContent>
        </Card>
      )}

      {data?.workspaces.map((w) => {
        const chat = chatOf.get(w.ref_id);
        const folders = foldersOf.get(w.ref_id) ?? [];
        const hasEnvironments = !!w.environments?.length;
        // The Environments tab: once it has one, or to add the first.
        const tabs = hasEnvironments || may;
        const view: View = tabs ? (views[w.name] ?? "repositories") : "repositories";
        const settings = (url: string) => {
          const r = byUrl.get(url);
          if (r) setOpen({ kind: "repository", repository: r });
        };
        const opens = (chat && "session" in chat) || w.page || folders.length > 0;
        return (
          <Tabs
            key={w.name}
            value={view}
            onValueChange={(v) => {
              setViews((was) => ({ ...was, [w.name]: v as View }));
              // Edit environments ends with its tab.
              if (v !== "environments") setEditing((e) => (e === w.name ? undefined : e));
            }}
          >
            <Card className="gap-2 py-4">
              <CardHeader className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 px-4">
                <CardTitle className="font-mono text-base">{w.name}</CardTitle>
                {tabs && (
                  <TabsList className="h-8">
                    <TabsTrigger value="repositories" className="text-xs">
                      Repositories
                    </TabsTrigger>
                    <TabsTrigger value="environments" className="text-xs">
                      Environments
                    </TabsTrigger>
                  </TabsList>
                )}
                <div className="ml-auto flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                  {hasEnvironments && <Waiting workspace={w.name} may={may} busy={busy} editing={editing === w.name} showEdit={view === "environments"} onEdit={() => setEditing((e) => (e === w.name ? undefined : w.name))} />}
                  {(opens || may) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`More for ${w.name}`} disabled={busy}>
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {chat && "session" in chat && (
                          <DropdownMenuItem title={chat.title ? `${chat.title}, in Jamie` : "Its chat, in Jamie"} onSelect={() => openChat(chat.session)}>
                            <MessageSquare className="size-4" />
                            Chat
                          </DropdownMenuItem>
                        )}
                        {w.page && (
                          <DropdownMenuItem title={`${w.page.name}, in the Knowledge app`} onSelect={() => void host.openLink(appLink(KNOWLEDGE, { node: w.page!.ref_id }))}>
                            <BookOpen className="size-4" />
                            Page
                          </DropdownMenuItem>
                        )}
                        {folders.length > 0 && (
                          <DropdownMenuItem title="Its files, such as its setup" onSelect={() => setOpen({ kind: "files", workspace: w, folders })}>
                            <FileCode className="size-4" />
                            Files
                          </DropdownMenuItem>
                        )}
                        {opens && may && <DropdownMenuSeparator />}
                        {may && (
                          <>
                            <DropdownMenuItem onSelect={() => setOpen({ kind: "add", workspace: w })}>Add repositories…</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setOpen({ kind: "rename", workspace: w })}>Rename…</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onSelect={() => setOpen({ kind: "delete", workspace: w })}>
                              Delete…
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex flex-col px-4">
                {looking[w.ref_id] && !(chat && "session" in chat) && (
                  <p className={`pb-2 text-sm ${looking[w.ref_id] === "looking" ? "text-muted-foreground" : ""}`}>
                    {looking[w.ref_id] === "looking"
                      ? "Opening its chat…"
                      : looking[w.ref_id] === "none"
                        ? "No chat about its setup turned up: nothing on this box sets workspaces up, or its setup was refused."
                        : "Its chat can't be opened from here: this box's strut can't find a chat about a workspace yet."}
                  </p>
                )}
                <TabsContent value="repositories" className="flex flex-col divide-y">
                  {w.repositories.map((url) => {
                    const r = byUrl.get(url);
                    if (!r) return null;
                    return (
                      <div key={url} className="flex items-start gap-3 py-2">
                        <div className="flex min-w-0 flex-1 flex-col">
                          <div className="flex flex-wrap items-center gap-2">
                            {may ? (
                              <button type="button" className="font-medium hover:underline" disabled={busy} title="Its settings" onClick={() => settings(url)}>
                                {r.name}
                              </button>
                            ) : (
                              <span className="font-medium">{r.name}</span>
                            )}
                            {r.branch && (
                              <span className="flex items-center gap-1 font-mono text-xs text-muted-foreground" title="its default branch">
                                <GitBranch className="size-3" />
                                {r.branch}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground" title={r.head ? `head ${r.head}` : undefined}>
                              {ago(r.checked, now)}
                            </span>
                          </div>
                          <span className="truncate text-xs text-muted-foreground select-all">{r.url}</span>
                          {r.problem && <span className="text-xs text-destructive">{r.problem}</span>}
                        </div>
                        {may && w.repositories.length > 1 && (
                          <Button variant="ghost" size="icon" aria-label={`Take ${r.name} out of ${w.name}`} title={`Take it out of ${w.name}`} disabled={busy} onClick={() => setOpen({ kind: "take", workspace: w, repository: r })}>
                            <X className="size-4" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </TabsContent>
                {tabs && (
                  <TabsContent value="environments">
                    <Environments
                      workspace={w.name}
                      uses={w.environments ?? []}
                      repositories={w.repositories.map((u) => byUrl.get(u)).filter((r): r is Repository => !!r)}
                      may={may}
                      admin={admin}
                      busy={busy}
                      now={now}
                      editing={editing === w.name}
                      act={act}
                      settings={settings}
                      takeOut={(url) => {
                        const r = byUrl.get(url);
                        if (r) setOpen({ kind: "take", workspace: w, repository: r });
                      }}
                    />
                  </TabsContent>
                )}
              </CardContent>
            </Card>
          </Tabs>
        );
      })}

      {open?.kind === "repository" && (
        <RepositoryDialog repository={open.repository} busy={busy} onClose={close} onSave={(ships, image, promote) => done(() => client.run(SHIPS, shipsConfig(open.repository.url, ships, image, promote)))} />
      )}

      {open?.kind === "setup" && (
        <SetUpDialog suggested={open.suggested} names={reachName} busy={busy} onClose={close} onSetUp={(note) => setUp(() => client.run<{ workspace: string }>(DEFAULT, note ? { note } : {}))} />
      )}

      {(open?.kind === "new" || open?.kind === "add") && (
        <PickDialog
          workspace={open.kind === "add" ? open.workspace : undefined}
          address={open.kind === "new" ? open.address : undefined}
          busy={busy}
          onClose={close}
          onSave={(name, repositories, note) =>
            open.kind === "new"
              ? setUp(() => client.run<{ workspace: string }>(WORKSPACE, { name, repositories, create: true, ...(note ? { note } : {}) }))
              : done(() => client.run(WORKSPACE, { name, repositories }))
          }
        />
      )}

      {open?.kind === "files" && <FilesDialog workspace={open.workspace} folders={open.folders} onClose={close} />}

      {open?.kind === "rename" && <RenameDialog workspace={open.workspace} busy={busy} onClose={close} onSave={(name) => done(() => client.run(RENAME, { workspace: open.workspace.name, name }))} />}

      {open?.kind === "delete" && (
        <AlertDialog open onOpenChange={(o) => !o && close()}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {open.workspace.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                The workspace goes{open.workspace.page ? ", with its page" : ""}, and so does whatever was set up for it.
                {onlyIn(open.workspace).length ? ` ${onlyIn(open.workspace).join(", ")} ${onlyIn(open.workspace).length === 1 ? "is" : "are"} in no other workspace, so ${onlyIn(open.workspace).length === 1 ? "it leaves" : "they leave"} the box.` : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const workspace = open.workspace.name;
                  close();
                  void act(() => client.run(DELETE, { workspace }));
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {open?.kind === "take" && (
        <AlertDialog open onOpenChange={(o) => !o && close()}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Take {open.repository.name} out of {open.workspace.name}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {open.repository.workspaces.length <= 1 ? `It is in no other workspace, so it leaves the box.` : `It stays in ${open.repository.workspaces.filter((n) => n !== open.workspace.name).join(", ")}.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const { workspace, repository } = open;
                  close();
                  void act(() => client.run(WORKSPACE, { name: workspace.name, remove: [repository.url] }));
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

/**
 * New workspace, or Add repositories to one: the repositories the viewer's
 * forges reach (strut's git/repositories, read as them), ticked, plus any
 * typed by address. Create writes the workspace and that is all: setting
 * it up is the package's that runs workspaces.
 */
function PickDialog(props: { workspace?: Workspace; address?: string; busy: boolean; onClose: () => void; onSave: (name: string, repositories: string[], note: string) => Promise<void> }) {
  const { workspace, address, busy, onClose, onSave } = props;
  const client = useStrutClient();
  // What the forges reach, read only while the dialog is open.
  const reach = useQuery({ queryKey: ["code", "reach"], queryFn: () => client.run<List>(LIST, { reachable: true }), staleTime: 60_000 });
  const [name, setName] = useState(workspace?.name ?? "");
  const [chosen, setChosen] = useState<string[]>([]);
  const [typed, setTyped] = useState<string[]>(address ? [address] : []);
  const [field, setField] = useState("");
  const [filter, setFilter] = useState("");
  const [note, setNote] = useState("");
  const holds = new Set(workspace?.repositories ?? []);
  const reachable = (reach.data?.reachable ?? []).filter((r) => !holds.has(r.url));
  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? reachable.filter((r) => r.name.toLowerCase().includes(f) || r.url.toLowerCase().includes(f)) : reachable;
  }, [reachable, filter]);
  const picked = [...new Set([...chosen, ...typed])];
  const toggle = (url: string, on: boolean) => setChosen((c) => (on ? [...new Set([...c, url])] : c.filter((u) => u !== url)));
  const addTyped = (e: FormEvent) => {
    e.preventDefault();
    const u = field.trim();
    if (u) setTyped((t) => [...new Set([...t, u])]);
    setField("");
  };
  const problems = [...(reach.data?.reach_problem ? [reach.data.reach_problem] : []), ...(reach.data?.hosts ?? []).filter((h) => h.problem).map((h) => `${h.host}: ${h.problem}`)];
  const ready = picked.length > 0 && (workspace || name.trim());
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{workspace ? `Add repositories to ${workspace.name}` : "New workspace"}</DialogTitle>
          <DialogDescription>
            {workspace ? "Each one goes in only when your own account reads it." : "A set of repositories to work on"}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-w-0 flex-col gap-3">
          {!workspace && (
            <div className="flex flex-col gap-1">
              <Label htmlFor="workspace-name">Name</Label>
              <Input id="workspace-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="such as hive" autoFocus />
            </div>
          )}
          <div className="flex flex-col gap-1">
            <Label>What your accounts reach</Label>
            {reach.isLoading && <p className="text-sm text-muted-foreground">Asking your forges…</p>}
            {reach.error && <p className="text-sm text-destructive">{message(reach.error)}</p>}
            {problems.map((p) => (
              <p key={p} className="text-xs text-muted-foreground">
                {p}
              </p>
            ))}
            {reachable.length > 8 && <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" aria-label="Filter the repositories" className="h-8" />}
            {reach.data && !reachable.length && <p className="text-sm text-muted-foreground">None here{workspace ? " that it doesn't hold" : ""}. Add one by its address below.</p>}
            <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
              {shown.map((r) => (
                <Label key={r.url} className="flex items-start gap-2 py-0.5 font-normal" title={r.url}>
                  <Checkbox className="mt-0.5" checked={chosen.includes(r.url)} onCheckedChange={(v) => toggle(r.url, v === true)} />
                  <span className="flex min-w-0 flex-col">
                    <span className="flex items-center gap-1">
                      <span className="font-medium">{r.name}</span>
                      {r.private && <Lock className="size-3 text-muted-foreground" aria-label="private" />}
                      <span className="truncate text-xs text-muted-foreground">{r.url.replace(/^https:\/\//, "").replace(/\/[^/]+$/, "")}</span>
                    </span>
                    {r.description && <span className="line-clamp-1 text-xs text-muted-foreground">{r.description}</span>}
                  </span>
                </Label>
              ))}
            </div>
          </div>
          <form onSubmit={addTyped} className="flex flex-col gap-1">
            <Label htmlFor="workspace-address">Or an address</Label>
            <div className="flex gap-2">
              <Input id="workspace-address" value={field} onChange={(e) => setField(e.target.value)} placeholder="https://example.com/team/app" />
              <Button type="submit" variant="outline" disabled={!field.trim()}>
                Add
              </Button>
            </div>
            {typed.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {typed.map((u) => (
                  <Badge key={u} variant="secondary" className="gap-1 font-mono" title={u}>
                    {tail(u)}
                    <button type="button" aria-label={`Leave ${u} out`} onClick={() => setTyped((t) => t.filter((x) => x !== u))}>
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </form>
          {!workspace && <NoteField value={note} onChange={setNote} />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || !ready || note.trim().length > NOTE_MOST} onClick={() => void onSave(workspace?.name ?? name.trim(), picked, note.trim())}>
            {busy ? "Working…" : workspace ? `Add ${picked.length || ""}`.trim() : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Set up's one field, optional: what the person knows that its setup
 *  should. It goes on the workspace as `note`, under "Set up <name>" in the
 *  chat its setup starts. */
function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const over = value.trim().length > NOTE_MOST;
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor="workspace-note">
        Additional information <span className="font-normal text-muted-foreground">(optional)</span>
      </Label>
      <Textarea id="workspace-note" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Any extra information for Jamie, such as which repo to serve the frontend from" className="max-h-48" />
      {over && <p className="text-xs text-destructive">At most {NOTE_MOST.toLocaleString()} characters: this is {value.trim().length.toLocaleString()}.</p>}
    </div>
  );
}

/** The suggested default workspace's Set up: what it holds, and the note. */
function SetUpDialog(props: { suggested: { name: string; repositories: string[] }; names: Map<string, string>; busy: boolean; onClose: () => void; onSetUp: (note: string) => Promise<void> }) {
  const { suggested, names, busy, onClose, onSetUp } = props;
  const [note, setNote] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length <= NOTE_MOST) void onSetUp(note.trim());
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Set up {suggested.name}</DialogTitle>
            <DialogDescription>
              {suggested.repositories.map((u) => names.get(u) ?? tail(u)).join(" · ")}. Jamie sets it up and bakes it, as you, in a chat of yours that opens here.
            </DialogDescription>
          </DialogHeader>
          <NoteField value={note} onChange={setNote} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || note.trim().length > NOTE_MOST}>
              {busy ? "Working…" : "Set up"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RenameDialog({ workspace, busy, onClose, onSave }: { workspace: Workspace; busy: boolean; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(workspace.name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim() && name.trim() !== workspace.name) void onSave(name.trim());
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Rename {workspace.name}</DialogTitle>
            <DialogDescription>It keeps its repositories and what was set up for it{workspace.page ? ", and its page takes the new name" : ""}.</DialogDescription>
          </DialogHeader>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Its new name" autoFocus />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !name.trim() || name.trim() === workspace.name}>
              Rename
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** When a version was written, in the viewer's words. */
const when = (iso: string) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");

/**
 * A workspace's files: each package's folder on its node, at a version
 * (the newest first), one file at a time. Read only.
 */
function FilesDialog({ workspace, folders, onClose }: { workspace: Workspace; folders: Folder[]; onClose: () => void }) {
  const client = useStrutClient();
  const run = (type: string, config: Record<string, unknown>) => client.run(type, config);
  const [pkg, setPkg] = useState(folders[0]!.package);
  const folder = folders.find((f) => f.package === pkg) ?? folders[0]!;
  const [version, setVersion] = useState(folder.versions[0]!.version);
  const [path, setPath] = useState<string>();
  // A version once written never changes.
  const read = useQuery({ queryKey: ["code", "files", workspace.ref_id, folder.package, version], queryFn: () => readFolder(run, workspace.ref_id, folder.package, version), staleTime: Infinity });
  const paths = ordered(Object.keys(read.data?.files ?? {}));
  const at = path && paths.includes(path) ? path : paths[0];
  const file = at !== undefined ? shown(read.data?.files[at]) : undefined;
  const pickFolder = (p: string) => {
    setPkg(p);
    setVersion((folders.find((f) => f.package === p) ?? folders[0]!).versions[0]!.version);
    setPath(undefined);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Files for {workspace.name}</DialogTitle>
          <DialogDescription>{folders.length > 1 ? "Kept by the packages that work on it" : `Kept by ${folder.package}`}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          {folders.length > 1 && (
            <NativeSelect size="sm" value={folder.package} onChange={(e) => pickFolder(e.target.value)} aria-label="Whose files">
              {folders.map((f) => (
                <NativeSelectOption key={f.package} value={f.package}>
                  {f.package}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          {folder.versions.length > 1 ? (
            <NativeSelect size="sm" value={String(version)} onChange={(e) => setVersion(Number(e.target.value))} aria-label="Which version">
              {folder.versions.map((v, i) => (
                <NativeSelectOption key={v.version} value={String(v.version)}>
                  Version {v.version} · {when(v.at)}
                  {i === 0 ? " (latest)" : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          ) : (
            <span className="text-sm text-muted-foreground">
              Version {version} · {when(folder.versions[0]!.at)}
            </span>
          )}
        </div>
        {/* One height whatever the file, so the dialog stays put. */}
        <div className="grid min-w-0 gap-3 sm:h-[min(60vh,32rem)] sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <nav className="flex max-h-32 flex-col overflow-y-auto sm:max-h-none" aria-label="Files">
            {paths.map((p) => (
              <Button key={p} variant={p === at ? "secondary" : "ghost"} size="sm" className="h-7 w-full shrink-0 justify-start font-mono text-xs" title={p} onClick={() => setPath(p)}>
                <span className="truncate">{p}</span>
              </Button>
            ))}
          </nav>
          <div className="h-[50vh] min-w-0 overflow-auto rounded-md border bg-muted/40 sm:h-auto">
            {read.error ? (
              <p className="p-3 text-sm text-destructive">{message(read.error)}</p>
            ) : read.isLoading ? (
              <p className="p-3 text-sm text-muted-foreground">Reading the files…</p>
            ) : file && "text" in file ? (
              <pre className="p-3 font-mono text-xs">{file.text}</pre>
            ) : file ? (
              <p className="p-3 text-sm text-muted-foreground">Not text: {file.bytes.toLocaleString()} bytes.</p>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

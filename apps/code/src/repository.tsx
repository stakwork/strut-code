// One repository's settings, opened by pressing its name on either of a
// workspace card's tabs: a section for each thing the box does with it. How
// it ships (`stadeum/code/ships`, with the workflow that promotes it) is the
// first, saved with Save. Its code index (stadeum/code-graph, when the box
// has it: ./code-index.ts) is the second, switches that act at once: its
// Concept, its index, its descriptions and its features.
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useStrutClient } from "@strut/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { takesPromote, type Ships } from "./cells";
import { changeIndex, describeLine, documentLine, featuresLine, indexLine, readIndex, type IndexRead, type Line, type Switches } from "./code-index";

export const SHIPS = "stadeum/code/ships";

/** What the dialog shows of a repository. */
export interface Settings {
  url: string;
  name: string;
  ships?: Ships;
  image?: string;
  promote?: string;
}

export function RepositoryDialog(props: { repository: Settings; busy: boolean; onClose: () => void; onSave: (ships: Ships | "none", image: string, promote: string) => Promise<void> }) {
  const { repository, busy, onClose, onSave } = props;
  // Image first for a repository that ships no way yet: most ship as one.
  const [ships, setShips] = useState<Ships | "none">(repository.ships ?? "image");
  const [image, setImage] = useState(repository.image ?? "");
  const [promote, setPromote] = useState(repository.promote ?? "");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void onSave(ships, image.trim(), promote.trim());
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-mono">{repository.name}</DialogTitle>
            <DialogDescription className="truncate">{repository.url}</DialogDescription>
          </DialogHeader>
          <section className="flex flex-col gap-2">
            <Label htmlFor="ships-as">How it ships</Label>
            <NativeSelect id="ships-as" value={ships} onChange={(e) => setShips(e.target.value as Ships | "none")}>
              <NativeSelectOption value="image">Image</NativeSelectOption>
              <NativeSelectOption value="branch">Branches</NativeSelectOption>
              <NativeSelectOption value="release">Releases</NativeSelectOption>
              <NativeSelectOption value="none">Not shipped</NativeSelectOption>
            </NativeSelect>
            {ships === "image" && <Input aria-label="Image" value={image} onChange={(e) => setImage(e.target.value)} placeholder="ghcr.io/acme/app" autoFocus />}
          </section>
          {takesPromote(ships) && (
            <section className="flex flex-col gap-2">
              <Label htmlFor="promote-with">Promote workflow</Label>
              <Input id="promote-with" value={promote} onChange={(e) => setPromote(e.target.value)} placeholder="promote.yml" />
              <p className="text-xs text-muted-foreground">
                Takes <code>commit</code> or <code>version</code>, and <code>channel</code>
              </p>
            </section>
          )}
          <CodeIndex url={repository.url} />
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

/** The repository's code index: shown only on a box with stadeum/code-graph. */
function CodeIndex({ url }: { url: string }) {
  const client = useStrutClient();
  const qc = useQueryClient();
  const run = (type: string, config: Record<string, unknown>) => client.run(type, config);
  const key = ["code", "index", url];
  const read = useQuery({ queryKey: key, queryFn: () => readIndex(run, url), refetchInterval: (q: { state: { data?: IndexRead } }) => (q.state.data && "unsupported" in q.state.data ? false : 30_000) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  if (!read.data || "unsupported" in read.data) return null;
  const { status, problem } = read.data;
  const change = async (set: Switches) => {
    setSaving(true);
    setError(undefined);
    try {
      const now: IndexRead = { status: await changeIndex(run, url, set), ...(problem ? { problem } : {}) };
      qc.setQueryData(key, now);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="flex flex-col gap-3 border-t pt-4">
      {status.document !== undefined && (
        <Toggle id="code-document" label="Document it" checked={status.document} disabled={saving} onChange={(document) => void change({ document })} line={documentLine(status)} />
      )}
      <Toggle id="code-index" label="Index its code" checked={status.index} disabled={saving} onChange={(index) => void change({ index })} line={indexLine(status, problem)} />
      <Toggle id="code-describe" label="Describe its code" checked={status.describe} disabled={saving || !status.index} onChange={(describe) => void change({ describe })} line={describeLine(status)} />
      {status.features !== undefined && (
        <Toggle id="code-features" label="Map its features" checked={status.features} disabled={saving || !status.index} onChange={(features) => void change({ features })} line={featuresLine(status)} />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </section>
  );
}

function Toggle(props: { id: string; label: string; checked: boolean; disabled: boolean; onChange: (on: boolean) => void; line?: Line }) {
  const { id, label, checked, disabled, onChange, line } = props;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        {line && <span className={`text-xs break-words ${line.error ? "text-destructive" : "text-muted-foreground"}`}>{line.text}</span>}
      </div>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </div>
  );
}

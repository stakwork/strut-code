// One repository's settings, opened by pressing its name on either of a
// workspace card's tabs: a section for each thing the box does with it. How
// it ships (`stadeum/code/ships`, with the workflow that promotes it) is the
// first, saved with Save. Its code index (stadeum/code-graph, when the box
// has it: ./code-index.ts) is the second, switches that act at once: its
// Concept, its index, its descriptions and its features. Turning its
// features on asks first how far back their first list reads and how
// detailed it is, until that list is made.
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
import { changeIndex, describeLine, documentLine, featuresLine, featuresSwitch, indexLine, readIndex, type Detail, type IndexRead, type Line, type Switches } from "./code-index";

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
  /** Turning its features on: their first list's choices, until Turn on or Cancel. */
  const [choosing, setChoosing] = useState(false);
  if (!read.data || "unsupported" in read.data) return null;
  const { status, problem } = read.data;
  /** Whether it was changed: a refusal is said under the switches. */
  const change = async (set: Switches): Promise<boolean> => {
    setSaving(true);
    setError(undefined);
    try {
      const now: IndexRead = { status: await changeIndex(run, url, set), ...(problem ? { problem } : {}) };
      qc.setQueryData(key, now);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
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
        <Toggle
          id="code-features"
          label="Map its features"
          checked={status.features || choosing}
          disabled={saving || !status.index}
          onChange={(on) => {
            const next = featuresSwitch(status, on, choosing);
            if (next === "ask" || next === "close") setChoosing(next === "ask");
            else void change(next);
          }}
          line={featuresLine(status)}
        />
      )}
      {choosing && (
        <FirstList
          days={status.lookback_days ?? 10}
          detail={status.feature_detail}
          disabled={saving}
          onCancel={() => setChoosing(false)}
          onTurnOn={(lookback_days, feature_detail) => void change({ features: true, lookback_days, feature_detail }).then((done) => done && setChoosing(false))}
        />
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </section>
  );
}

/** Its features' first list, chosen as they are turned on: how many days back it reads, and how detailed it is. */
function FirstList(props: { days: number; detail?: Detail; disabled: boolean; onCancel: () => void; onTurnOn: (days: number, detail: Detail | null) => void }) {
  const [days, setDays] = useState(String(props.days));
  const [detail, setDetail] = useState<Detail | "">(props.detail ?? "");
  const n = Number(days);
  const valid = days.trim() !== "" && Number.isInteger(n) && n >= 0;
  const turnOn = () => valid && props.onTurnOn(n, detail || null);
  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="features-days">Read back</Label>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Input
            id="features-days"
            type="number"
            min={0}
            className="w-20"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              turnOn();
            }}
          />
          days
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="features-detail">Detail</Label>
        <NativeSelect id="features-detail" value={detail} onChange={(e) => setDetail(e.target.value as Detail | "")}>
          <NativeSelectOption value="">By its size</NativeSelectOption>
          <NativeSelectOption value="fewer">Fewer features</NativeSelectOption>
          <NativeSelectOption value="more">More features</NativeSelectOption>
        </NativeSelect>
      </div>
      <p className="text-xs text-muted-foreground">Used once, for its first list of features.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={props.onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={props.disabled || !valid} onClick={turnOn}>
          Turn on
        </Button>
      </div>
    </div>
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

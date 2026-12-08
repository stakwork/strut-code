// One repository's settings, opened by pressing its name on either of a
// workspace card's tabs: a section for each thing the box does with it. How
// it ships (`stadeum/code/ships`, with the workflow that promotes it) is the first; what reads or describes the
// repository later adds its own section here, not a dialog of its own.
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { takesPromote, type Ships } from "./cells";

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

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addLinksToEntries } from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Label, Select, Textarea } from "@/components/ui/input";
import { parseBulkPaste } from "@/lib/bulkPaste";
import { LINK_TYPE_LABELS } from "@/lib/linkType";
import type { LinkType, Scope } from "@/lib/types";

const TYPES: LinkType[] = ["video", "article", "problem", "other"];

function BulkPasteForm({
  entryIds,
  contextLabel,
  scope,
  onClose,
}: {
  entryIds: string[];
  contextLabel: string;
  scope: Scope;
  onClose: () => void;
}) {
  const router = useRouter();
  const [text, setText] = React.useState("");
  const [typeOverrides, setTypeOverrides] = React.useState<Record<number, LinkType>>({});
  const [busy, setBusy] = React.useState(false);

  const lines = React.useMemo(() => parseBulkPaste(text), [text]);
  const validLines = lines
    .map((line, index) => ({
      ...line,
      type: typeOverrides[index] ?? line.type,
      index,
    }))
    .filter((line) => line.valid);
  const invalidCount = lines.length - validLines.length;

  async function handleSubmit() {
    if (validLines.length === 0) {
      toast.error("Paste at least one valid URL.");
      return;
    }
    setBusy(true);
    const res = await addLinksToEntries(scope, {
      entryIds,
      links: validLines.map(({ title, url, type }) => ({ title, url, type })),
    });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      onClose();
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="bulk-text">Links</Label>
        <Textarea
          id="bulk-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={`Two Sum | https://leetcode.com/problems/two-sum/\nhttps://www.youtube.com/watch?v=...`}
          className="font-mono text-xs"
        />
        <p className="mt-1.5 text-xs text-muted-foreground">
          Type is detected from the domain. You can change it below. Added to: {contextLabel}.
        </p>
      </div>

      {lines.length > 0 && (
        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {lines.map((line, index) => (
            <div
              key={index}
              className={`rounded-xl border p-2.5 text-sm ${
                line.valid ? "border-border" : "border-danger/40 bg-danger/5"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium">{line.valid ? line.title : "Invalid URL"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {line.valid ? line.url : line.error}
                  </p>
                </div>
                {line.valid && (
                  <Select
                    aria-label={`Type for link ${index + 1}`}
                    value={typeOverrides[index] ?? line.type}
                    onChange={(e) =>
                      setTypeOverrides((prev) => ({
                        ...prev,
                        [index]: e.target.value as LinkType,
                      }))
                    }
                    className="h-8 w-32 shrink-0 pl-2.5 pr-8 text-xs"
                  >
                    {TYPES.map((t) => (
                      <option key={t} value={t}>
                        {LINK_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {validLines.length} valid{invalidCount > 0 ? `, ${invalidCount} invalid (skipped)` : ""}
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={busy || validLines.length === 0}>
            {busy
              ? "Adding..."
              : `Add ${validLines.length} ${validLines.length === 1 ? "link" : "links"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function BulkPasteDialog({
  open,
  onOpenChange,
  entryIds,
  contextLabel,
  scope = "team",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entryIds: string[];
  contextLabel: string;
  scope?: Scope;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Bulk paste links"
        description={`One URL per line, or "Title | URL". Added to: ${contextLabel}.`}
        className="max-w-2xl"
      >
        {open && (
          <BulkPasteForm
            key={entryIds.join(",")}
            entryIds={entryIds}
            contextLabel={contextLabel}
            scope={scope}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

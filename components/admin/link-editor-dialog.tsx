"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addLink, addLinksToEntries, updateLink } from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { detectLinkType, LINK_TYPE_LABELS } from "@/lib/linkType";
import { normalizeUrl } from "@/lib/bulkPaste";
import type { LinkType, Resource, Scope } from "@/lib/types";

export type LinkEditorTarget =
  | { mode: "add"; entryId: string; entryCount?: number }
  | { mode: "edit"; entryId: string; resource: Resource }
  | { mode: "multi"; entryIds: string[] };

const TYPES: LinkType[] = ["video", "article", "problem", "other"];

function LinkForm({
  target,
  scope,
  onClose,
}: {
  target: LinkEditorTarget;
  scope: Scope;
  onClose: () => void;
}) {
  const router = useRouter();
  const editing = target.mode === "edit" ? target.resource : null;
  const [title, setTitle] = React.useState(editing?.title ?? "");
  const [url, setUrl] = React.useState(editing?.url ?? "");
  const [type, setType] = React.useState<LinkType>(editing?.type ?? "other");
  const [typeTouched, setTypeTouched] = React.useState(Boolean(editing));
  const [busy, setBusy] = React.useState(false);

  function handleUrlChange(value: string) {
    setUrl(value);
    if (!typeTouched && value.trim()) {
      setType(detectLinkType(value.trim()));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required.");
      return;
    }
    const cleanUrl = normalizeUrl(url);
    if (!cleanUrl) {
      toast.error("URL must start with http:// or https://");
      return;
    }
    setBusy(true);
    let res;
    if (target.mode === "edit") {
      res = await updateLink(scope, { id: target.resource.id, title, url: cleanUrl, type });
    } else if (target.mode === "add") {
      res = await addLink(scope, { entryId: target.entryId, title, url: cleanUrl, type });
    } else {
      res = await addLinksToEntries(scope, {
        entryIds: target.entryIds,
        links: [{ title, url: cleanUrl, type }],
      });
    }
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="link-url">URL</Label>
        <Input
          id="link-url"
          type="url"
          inputMode="url"
          placeholder="https://..."
          value={url}
          onChange={(e) => handleUrlChange(e.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="link-title">Title</Label>
        <Input
          id="link-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Two Sum - LeetCode"
          maxLength={200}
          required
        />
      </div>
      <div>
        <Label htmlFor="link-type">Type</Label>
        <Select
          id="link-type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as LinkType);
            setTypeTouched(true);
          }}
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {LINK_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving..." : target.mode === "edit" ? "Save link" : "Add link"}
        </Button>
      </div>
    </form>
  );
}

export function LinkEditorDialog({
  target,
  onClose,
  scope = "team",
}: {
  target: LinkEditorTarget | null;
  onClose: () => void;
  scope?: Scope;
}) {
  const heading =
    target?.mode === "edit"
      ? "Edit link"
      : target?.mode === "multi"
        ? `Add link to ${target.entryIds.length} entries`
        : "Add link";

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title={heading}
        description={
          target?.mode === "multi"
            ? "The same link will be added to each selected entry."
            : "Opens in a new tab for everyone."
        }
      >
        {target && (
          <LinkForm
            key={target.mode === "edit" ? `edit-${target.resource.id}` : `new-${target.mode}`}
            target={target}
            scope={scope}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

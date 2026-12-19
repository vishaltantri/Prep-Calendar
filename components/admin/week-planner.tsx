"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  GripVertical,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  copyLastWeek,
  deleteEntry,
  deleteLink,
  moveEntry,
  reorderLinks,
} from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/input";
import { LinkTypeIcon } from "@/components/calendar/link-list";
import { chipClass, colorClass } from "@/lib/colors";
import {
  formatShortDate,
  getWeekDays,
  getWeekStart,
  shiftWeek,
  weekdayShort,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { AdminEntry, Resource, Scope } from "@/lib/types";
import { BulkPasteDialog } from "./bulk-paste-dialog";
import { LinkEditorDialog, type LinkEditorTarget } from "./link-editor-dialog";

function LinkList({
  entryId,
  resources,
  scope,
  onEdit,
  onDelete,
}: {
  entryId: string;
  resources: Resource[];
  scope: Scope;
  onEdit: (resource: Resource) => void;
  onDelete: (resource: Resource) => void;
}) {
  const router = useRouter();
  const [ordered, setOrdered] = React.useState<Resource[]>(resources);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overId, setOverId] = React.useState<string | null>(null);

  async function saveOrder(next: Resource[]) {
    const previous = ordered;
    setOrdered(next);
    const res = await reorderLinks(scope, { entryId, orderedIds: next.map((r) => r.id) });
    if (!res.ok) {
      setOrdered(previous);
      toast.error(res.message);
    } else {
      router.refresh();
    }
  }

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const dragged = ordered.find((r) => r.id === dragId);
    if (!dragged) return;
    const without = ordered.filter((r) => r.id !== dragId);
    const targetIndex = without.findIndex((r) => r.id === targetId);
    if (targetIndex === -1) return;
    const next = [...without];
    next.splice(targetIndex, 0, dragged);
    setDragId(null);
    setOverId(null);
    void saveOrder(next);
  }

  function moveByIndex(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    void saveOrder(next);
  }

  if (ordered.length === 0) {
    return <p className="rounded-lg border border-dashed border-border px-2 py-2 text-xs text-muted-foreground">No links yet.</p>;
  }

  return (
    <ul className="space-y-1.5">
      {ordered.map((resource, index) => (
        <li
          key={resource.id}
          draggable
          onDragStart={(e) => {
            setDragId(resource.id);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", resource.id);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
          onDragOver={(e) => {
            if (!dragId) return;
            e.preventDefault();
            setOverId(resource.id);
          }}
          onDrop={(e) => {
            e.preventDefault();
            handleDrop(resource.id);
          }}
          className={cn(
            "group flex items-start gap-1.5 rounded-lg border border-border bg-background/70 p-2 text-xs transition",
            dragId === resource.id && "opacity-50",
            overId === resource.id && dragId !== resource.id && "border-primary ring-1 ring-primary/40",
          )}
        >
          <span
            className="mt-0.5 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing"
            aria-hidden="true"
            title="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 font-medium text-foreground hover:text-primary"
            >
              <LinkTypeIcon type={resource.type} className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{resource.title}</span>
            </a>
            <p className="truncate text-[11px] text-muted-foreground">{resource.type}</p>
            <div className="mt-1 flex items-center gap-0.5">
              <button
                type="button"
                aria-label={`Move ${resource.title} up`}
                onClick={() => moveByIndex(index, -1)}
                disabled={index === 0}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label={`Move ${resource.title} down`}
                onClick={() => moveByIndex(index, 1)}
                disabled={index === ordered.length - 1}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label={`Edit ${resource.title}`}
                onClick={() => onEdit(resource)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${resource.title}`}
                onClick={() => onDelete(resource)}
                className="rounded p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function WeekPlanner({
  weekStart,
  days,
  entries,
  today,
  scope = "team",
  heading = "Weekly planner",
  basePath = "/admin/week",
  headingLevel = "h1",
}: {
  weekStart: string;
  days: string[];
  entries: AdminEntry[];
  today: string;
  scope?: Scope;
  heading?: string;
  basePath?: string;
  headingLevel?: "h1" | "h2";
}) {
  const router = useRouter();
  const HeadingTag = headingLevel;
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [linkTarget, setLinkTarget] = React.useState<LinkEditorTarget | null>(null);
  const [bulkContext, setBulkContext] = React.useState<{ entryIds: string[]; label: string } | null>(null);
  const [deleteEntryTarget, setDeleteEntryTarget] = React.useState<AdminEntry | null>(null);
  const [deleteLinkTarget, setDeleteLinkTarget] = React.useState<Resource | null>(null);
  const [copyOpen, setCopyOpen] = React.useState(false);
  const [copyLinks, setCopyLinks] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const entriesByDate = React.useMemo(() => {
    const map: Record<string, AdminEntry[]> = {};
    for (const entry of entries) (map[entry.scheduled_date] ??= []).push(entry);
    return map;
  }, [entries]);

  const selectedEntries = React.useMemo(
    () => entries.filter((e) => selectedIds.has(e.id)),
    [entries, selectedIds],
  );
  const selectedEntryIds = React.useMemo(
    () => new Set(selectedEntries.map((e) => e.id)),
    [selectedEntries],
  );
  const selectedTaskIds = React.useMemo(
    () => new Set(selectedEntries.map((e) => e.task_id)),
    [selectedEntries],
  );
  const selectedTask = selectedEntries[0]?.task ?? null;

  function canSelect(entry: AdminEntry) {
    return selectedTaskIds.size === 0 || selectedTaskIds.has(entry.task_id);
  }

  function toggleSelect(entry: AdminEntry) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(entry.id)) next.delete(entry.id);
      else if (canSelect(entry)) next.add(entry.id);
      else toast.error("Pick entries of the same task to add a shared link.");
      return next;
    });
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  const dayOptions = React.useMemo(() => {
    const nextWeek = getWeekDays(shiftWeek(weekStart, 1));
    return [...days, ...nextWeek];
  }, [days, weekStart]);

  async function handleMove(entry: AdminEntry, date: string) {
    if (date === entry.scheduled_date) return;
    const res = await moveEntry(scope, { entryId: entry.id, date });
    if (res.ok) {
      toast.success(`Moved to ${weekdayShort(date)}, ${formatShortDate(date)}`);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  async function handleDeleteEntry() {
    if (!deleteEntryTarget) return;
    setBusy(true);
    const res = await deleteEntry(scope, { entryId: deleteEntryTarget.id });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setDeleteEntryTarget(null);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  async function handleDeleteLink() {
    if (!deleteLinkTarget) return;
    setBusy(true);
    const res = await deleteLink(scope, { id: deleteLinkTarget.id });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setDeleteLinkTarget(null);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  async function handleCopyLastWeek() {
    setBusy(true);
    const res = await copyLastWeek(scope, { weekStart, includeLinks: copyLinks });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setCopyOpen(false);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  const prevWeek = shiftWeek(weekStart, -1);
  const nextWeek = shiftWeek(weekStart, 1);
  const thisWeek = getWeekStart(today);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <HeadingTag className="text-2xl font-bold tracking-tight">{heading}</HeadingTag>
          <p className="text-sm text-muted-foreground">
            {formatShortDate(days[0])} – {formatShortDate(days[6])}, {days[6].slice(0, 4)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="outline" size="icon" aria-label="Previous week">
            <Link href={`${basePath}?w=${prevWeek}`}>
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant={weekStart === thisWeek ? "default" : "outline"} size="sm">
            <Link href={`${basePath}?w=${thisWeek}`}>This week</Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Next week">
            <Link href={`${basePath}?w=${nextWeek}`}>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCopyOpen(true)}>
            <Copy className="h-4 w-4" />
            Copy last week
          </Button>
        </div>
      </div>

      {selectedEntries.length > 0 && (
        <div className="sticky top-14 z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-card p-3 shadow-md">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium">{selectedEntries.length} selected</span>
            {selectedTask && (
              <span className={chipClass(selectedTask.color)}>
                <span className={cn(colorClass(selectedTask.color), "task-dot h-1.5 w-1.5 rounded-full")} />
                {selectedTask.title}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              onClick={() => setLinkTarget({ mode: "multi", entryIds: [...selectedEntryIds] })}
            >
              <Link2 className="h-3.5 w-3.5" />
              Add same link to all
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setBulkContext({
                  entryIds: [...selectedEntryIds],
                  label: `${selectedEntries.length} selected entries`,
                })
              }
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Bulk paste to selected
            </Button>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((day) => {
          const dayEntries = entriesByDate[day] ?? [];
          const isToday = day === today;
          return (
            <section
              key={day}
              aria-label={`${weekdayShort(day)}, ${formatShortDate(day)}`}
              className={cn(
                "flex flex-col gap-2 rounded-xl border border-border bg-card p-2",
                isToday && "border-primary/40 bg-accent/30",
              )}
            >
              <header className="flex items-center justify-between px-1">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {weekdayShort(day)}
                  </p>
                  <p className="text-sm font-semibold">
                    {formatShortDate(day)}
                    {isToday && <span className="ml-1.5 text-xs font-medium text-primary">Today</span>}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">{dayEntries.length}</span>
              </header>

              {dayEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-2 py-3 text-center text-xs text-muted-foreground">
                  No entries
                </p>
              ) : (
                dayEntries.map((entry) => {
                  const selected = selectedEntryIds.has(entry.id);
                  const disabled = !selected && !canSelect(entry);
                  return (
                    <article
                      key={entry.id}
                      className={cn(
                        "space-y-2 rounded-xl border p-2",
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border bg-background/60",
                      )}
                    >
                      <div className="flex items-start gap-1.5">
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={disabled}
                          onChange={() => toggleSelect(entry)}
                          aria-label={`Select ${entry.task.title} on ${formatShortDate(day)}`}
                          title={
                            disabled
                              ? "Select entries of the same task to add a shared link"
                              : "Select entry"
                          }
                          className="mt-1 h-4 w-4 accent-[var(--primary)]"
                        />
                        <span
                          className={`${chipClass(entry.task.color)} min-w-0 flex-1 items-center rounded-lg px-2 py-1 text-xs font-semibold`}
                        >
                          <span
                            className={cn(
                              colorClass(entry.task.color),
                              "task-dot h-1.5 w-1.5 shrink-0 rounded-full",
                            )}
                          />
                          <span className="truncate">{entry.task.title}</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.task.title} entry on ${formatShortDate(day)}`}
                          onClick={() => setDeleteEntryTarget(entry)}
                          className="rounded-md p-1 text-muted-foreground hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <Select
                        aria-label={`Move ${entry.task.title} to another day`}
                        value={entry.scheduled_date}
                        onChange={(e) => void handleMove(entry, e.target.value)}
                        className="h-8 rounded-lg pl-2 pr-8 text-xs"
                      >
                        {dayOptions.map((d) => (
                          <option key={d} value={d}>
                            {weekdayShort(d)}, {formatShortDate(d)}
                            {d === entry.scheduled_date ? " (current)" : ""}
                          </option>
                        ))}
                      </Select>

                      <LinkList
                        key={entry.resources.map((r) => `${r.id}:${r.position}`).join(",")}
                        entryId={entry.id}
                        resources={entry.resources}
                        scope={scope}
                        onEdit={(resource) =>
                          setLinkTarget({ mode: "edit", entryId: entry.id, resource })
                        }
                        onDelete={(resource) => setDeleteLinkTarget(resource)}
                      />

                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 flex-1 px-2 text-xs"
                          onClick={() => setLinkTarget({ mode: "add", entryId: entry.id })}
                        >
                          <Plus className="h-3 w-3" />
                          Add link
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          aria-label={`Bulk paste links for ${entry.task.title} on ${formatShortDate(day)}`}
                          title="Bulk paste links"
                          onClick={() =>
                            setBulkContext({
                              entryIds: [entry.id],
                              label: `${entry.task.title} · ${formatShortDate(day)}`,
                            })
                          }
                        >
                          <ClipboardPaste className="h-3 w-3" />
                        </Button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          );
        })}
      </div>

      <LinkEditorDialog target={linkTarget} onClose={() => setLinkTarget(null)} scope={scope} />

      <BulkPasteDialog
        open={bulkContext !== null}
        onOpenChange={(open) => !open && setBulkContext(null)}
        entryIds={bulkContext?.entryIds ?? []}
        contextLabel={bulkContext?.label ?? ""}
        scope={scope}
      />

      <ConfirmDialog
        open={deleteEntryTarget !== null}
        onOpenChange={(open) => !open && setDeleteEntryTarget(null)}
        title="Delete entry?"
        description={
          <>
            Delete <strong>{deleteEntryTarget?.task.title}</strong> from{" "}
            {deleteEntryTarget ? formatShortDate(deleteEntryTarget.scheduled_date) : ""}? Its links
            and {scope === "personal" ? "your" : "everyone's"} completion records for it will also
            be removed.
          </>
        }
        confirmLabel="Delete entry"
        busy={busy}
        onConfirm={handleDeleteEntry}
      />

      <ConfirmDialog
        open={deleteLinkTarget !== null}
        onOpenChange={(open) => !open && setDeleteLinkTarget(null)}
        title="Delete link?"
        description={
          <>
            Delete <strong>{deleteLinkTarget?.title}</strong>? This cannot be undone.
          </>
        }
        confirmLabel="Delete link"
        busy={busy}
        onConfirm={handleDeleteLink}
      />

      <ConfirmDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        title="Copy last week?"
        description={
          <div className="space-y-3">
            <p>
              Duplicate last week&apos;s entries into this week (
              {formatShortDate(days[0])} – {formatShortDate(days[6])}). Entries that already exist
              on the same day are skipped.
            </p>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={copyLinks}
                onChange={(e) => setCopyLinks(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              Also copy links to the new entries
            </label>
            <p className="text-xs">Tip: copy tasks only if you want to add fresh links.</p>
          </div>
        }
        confirmLabel="Copy entries"
        destructive={false}
        busy={busy}
        onConfirm={handleCopyLastWeek}
      />
    </div>
  );
}

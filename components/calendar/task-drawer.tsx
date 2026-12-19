"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ClipboardPaste, Loader2, Lock, Pencil, Plus, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import {
  deleteLink,
  deleteTask,
  getTaskEntryCount,
} from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { BulkPasteDialog } from "@/components/admin/bulk-paste-dialog";
import { LinkEditorDialog, type LinkEditorTarget } from "@/components/admin/link-editor-dialog";
import { TaskFormDialog } from "@/components/admin/task-form";
import { chipClass, colorClass } from "@/lib/colors";
import { formatFullDate } from "@/lib/dates";
import type { CalendarEntry, Resource } from "@/lib/types";
import { ResourceLink } from "./link-list";

export function TaskDrawer({
  entry,
  open,
  onOpenChange,
  isLoggedIn,
  userId,
  enablePersonalTasks,
  completed,
  pending,
  onToggle,
}: {
  entry: CalendarEntry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isLoggedIn: boolean;
  userId: string | null;
  enablePersonalTasks: boolean;
  completed: boolean;
  pending: boolean;
  onToggle: (entry: CalendarEntry, next: boolean) => void;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = React.useState(false);
  const [linkTarget, setLinkTarget] = React.useState<LinkEditorTarget | null>(null);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [deleteLinkTarget, setDeleteLinkTarget] = React.useState<Resource | null>(null);
  const [deleteTaskOpen, setDeleteTaskOpen] = React.useState(false);
  const [entryCount, setEntryCount] = React.useState(0);
  const [busy, setBusy] = React.useState(false);

  // Personal tasks: edit/delete and link management for the owner only.
  const isOwner =
    enablePersonalTasks && entry !== null && entry.owner_id !== null && entry.owner_id === userId;

  async function askDeleteTask() {
    if (!entry) return;
    const res = await getTaskEntryCount({ id: entry.task.id });
    setEntryCount(res.ok ? res.count : 0);
    setDeleteTaskOpen(true);
  }

  async function confirmDeleteTask() {
    if (!entry) return;
    setBusy(true);
    const res = await deleteTask("personal", { id: entry.task.id });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setDeleteTaskOpen(false);
      onOpenChange(false);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  async function confirmDeleteLink() {
    if (!deleteLinkTarget) return;
    setBusy(true);
    const res = await deleteLink("personal", { id: deleteLinkTarget.id });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setDeleteLinkTarget(null);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" title={entry?.task.title ?? "Task details"}>
          {entry && (
            <div className="flex h-full flex-col">
              <div className="space-y-4 p-4 sm:p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`${chipClass(entry.task.color)} ${entry.owner_id !== null ? "border-dashed" : ""} rounded-full px-2.5 py-0.5 text-xs font-medium`}
                    >
                      <span
                        className={`${colorClass(entry.task.color)} task-dot h-1.5 w-1.5 rounded-full`}
                      />
                      {entry.task.category || "Study task"}
                    </span>
                    {entry.owner_id !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        <User className="h-3 w-3" />
                        Mine
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight">{entry.task.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatFullDate(entry.scheduled_date)}
                  </p>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit task
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger/10"
                      onClick={() => void askDeleteTask()}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete task
                    </Button>
                  </div>
                )}

                {(entry.task.description || entry.note) && (
                  <div className="space-y-2 rounded-xl bg-muted/60 p-3 text-sm">
                    {entry.task.description && <p>{entry.task.description}</p>}
                    {entry.note && (
                      <p className="text-muted-foreground">
                        <span className="font-medium text-foreground">Note: </span>
                        {entry.note}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Resources{" "}
                      <span className="font-normal text-muted-foreground">
                        ({entry.resources.length})
                      </span>
                    </h3>
                    {isOwner && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setLinkTarget({ mode: "add", entryId: entry.id })}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add link
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Bulk paste links"
                          title="Bulk paste links"
                          onClick={() => setBulkOpen(true)}
                        >
                          <ClipboardPaste className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                  {entry.resources.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                      {isOwner
                        ? "No links yet. Add a link or paste several at once."
                        : "No links for this task yet."}
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {entry.resources.map((resource) => (
                        <li key={resource.id}>
                          {isOwner ? (
                            <div className="flex items-start gap-1.5">
                              <div className="min-w-0 flex-1">
                                <ResourceLink resource={resource} />
                              </div>
                              <div className="flex shrink-0 flex-col gap-1">
                                <button
                                  type="button"
                                  aria-label={`Edit ${resource.title}`}
                                  onClick={() =>
                                    setLinkTarget({ mode: "edit", entryId: entry.id, resource })
                                  }
                                  className="rounded-md border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Delete ${resource.title}`}
                                  onClick={() => setDeleteLinkTarget(resource)}
                                  className="rounded-md border border-border p-2 text-muted-foreground hover:bg-danger/10 hover:text-danger"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <ResourceLink resource={resource} />
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-auto border-t border-border bg-card/95 p-4 backdrop-blur sm:p-5">
                {isLoggedIn ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={completed}
                    disabled={pending}
                    onClick={() => onToggle(entry, !completed)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${
                      completed
                        ? "bg-success/15 text-success"
                        : "bg-muted text-foreground hover:bg-muted/70"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {pending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            completed ? "border-success bg-success text-white" : "border-input"
                          }`}
                        >
                          {completed && <Check className="h-3.5 w-3.5" />}
                        </span>
                      )}
                      {completed ? "Completed" : "Mark as done"}
                    </span>
                    <span
                      className={`relative h-6 w-11 rounded-full transition ${
                        completed ? "bg-success" : "bg-input"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                          completed ? "left-[calc(100%-1.375rem)]" : "left-0.5"
                        }`}
                      />
                    </span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={false}
                      aria-disabled="true"
                      disabled
                      className="flex w-full items-center justify-between gap-3 rounded-xl bg-muted px-4 py-3 text-sm font-medium text-muted-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <Lock className="h-4 w-4" />
                        Mark as done
                      </span>
                      <span className="relative h-6 w-11 rounded-full bg-input">
                        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow" />
                      </span>
                    </button>
                    <p className="text-center text-xs text-muted-foreground">
                      <Link
                        href="/login?next=/calendar"
                        className="font-medium text-primary hover:underline"
                      >
                        Log in to track your progress
                      </Link>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {entry && isOwner && (
        <>
          <TaskFormDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            task={entry.task}
            scope="personal"
          />
          <LinkEditorDialog
            target={linkTarget}
            onClose={() => setLinkTarget(null)}
            scope="personal"
          />
          <BulkPasteDialog
            open={bulkOpen}
            onOpenChange={setBulkOpen}
            entryIds={[entry.id]}
            contextLabel={`${entry.task.title} · ${formatFullDate(entry.scheduled_date)}`}
            scope="personal"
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
            onConfirm={confirmDeleteLink}
          />
          <ConfirmDialog
            open={deleteTaskOpen}
            onOpenChange={setDeleteTaskOpen}
            title="Delete task?"
            description={
              <>
                Delete <strong>{entry.task.title}</strong>?
                {entryCount > 0 ? (
                  <>
                    {" "}
                    This will also remove{" "}
                    <strong>
                      {entryCount} {entryCount === 1 ? "scheduled entry" : "scheduled entries"}
                    </strong>{" "}
                    and their links, and your completion records for them. This cannot be undone.
                  </>
                ) : (
                  " This cannot be undone."
                )}
              </>
            }
            confirmLabel="Delete task"
            busy={busy}
            onConfirm={confirmDeleteTask}
          />
        </>
      )}

    </>
  );
}

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteTask, setTaskArchived } from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { chipClass, colorClass } from "@/lib/colors";
import type { Scope, Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TaskFormDialog } from "./task-form";

export interface TaskWithCount extends Task {
  entryCount: number;
}

export function TaskManager({
  tasks,
  scope = "team",
  heading = "Task library",
  subheading = "Reusable templates. Schedule them from the planner or the schedule page.",
  emptyText = 'No tasks yet. Create your first task, like "DSA" or "Web Dev".',
  autoOpenNew = false,
  headingLevel = "h1",
}: {
  tasks: TaskWithCount[];
  scope?: Scope;
  heading?: string;
  subheading?: string;
  emptyText?: string;
  autoOpenNew?: boolean;
  headingLevel?: "h1" | "h2";
}) {
  const router = useRouter();
  const [formOpen, setFormOpen] = React.useState(autoOpenNew);
  const [editing, setEditing] = React.useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<TaskWithCount | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [showArchived, setShowArchived] = React.useState(false);

  const visible = tasks.filter((t) => (showArchived ? true : !t.archived));
  const archivedCount = tasks.filter((t) => t.archived).length;
  const HeadingTag = headingLevel;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setFormOpen(true);
  }

  async function handleArchive(task: TaskWithCount) {
    const res = await setTaskArchived(scope, { id: task.id, archived: !task.archived });
    if (res.ok) {
      toast.success(res.message);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    const res = await deleteTask(scope, { id: deleteTarget.id });
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      setDeleteTarget(null);
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <HeadingTag className="text-2xl font-bold tracking-tight">{heading}</HeadingTag>
          <p className="text-sm text-muted-foreground">{subheading}</p>
        </div>
        <div className="flex items-center gap-2">
          {archivedCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => setShowArchived((v) => !v)}>
              {showArchived ? "Hide archived" : `Show archived (${archivedCount})`}
            </Button>
          )}
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            New task
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground sm:py-10">
            {emptyText}
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((task) => (
            <li key={task.id}>
              <Card className={cn("flex h-full flex-col", task.archived && "opacity-70")}>
                <CardContent className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`${chipClass(task.color)} rounded-lg px-2.5 py-1 text-sm font-semibold`}
                      >
                        <span
                          className={`${colorClass(task.color)} task-dot h-2 w-2 rounded-full`}
                        />
                        {task.title}
                      </span>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                        {task.category && (
                          <span className="rounded-md bg-muted px-2 py-0.5">{task.category}</span>
                        )}
                        {task.archived && (
                          <span className="rounded-md bg-muted px-2 py-0.5">Archived</span>
                        )}
                        <span className="rounded-md bg-muted px-2 py-0.5">
                          {task.entryCount} {task.entryCount === 1 ? "entry" : "entries"}
                        </span>
                      </div>
                    </div>
                  </div>
                  {task.description && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">{task.description}</p>
                  )}
                  <div className="mt-auto flex flex-wrap gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => openEdit(task)}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void handleArchive(task)}>
                      {task.archived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                      {task.archived ? "Restore" : "Archive"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger/10"
                      onClick={() => setDeleteTarget(task)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} task={editing} scope={scope} />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete task?"
        description={
          <>
            Are you sure you want to delete <strong>{deleteTarget?.title}</strong>?
            {deleteTarget && deleteTarget.entryCount > 0 ? (
              <>
                {" "}
                This will also remove{" "}
                <strong>
                  {deleteTarget.entryCount}{" "}
                  {deleteTarget.entryCount === 1 ? "scheduled entry" : "scheduled entries"}
                </strong>{" "}
                and their links. This cannot be undone.
              </>
            ) : (
              " This cannot be undone."
            )}
          </>
        }
        confirmLabel="Delete task"
        busy={busy}
        onConfirm={handleDelete}
      />
    </div>
  );
}

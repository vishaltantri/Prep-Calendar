"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createTask, deleteTask, setTaskArchived, updateTask } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { TASK_COLORS, TASK_COLOR_LABELS, chipClass, colorClass } from "@/lib/colors";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface TaskWithCount extends Task {
  entryCount: number;
}

function TaskFormBody({
  task,
  onDone,
  onCancel,
}: {
  task: Task | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState(task?.title ?? "");
  const [description, setDescription] = React.useState(task?.description ?? "");
  const [category, setCategory] = React.useState(task?.category ?? "");
  const [color, setColor] = React.useState(task?.color ?? "blue");
  const [busy, setBusy] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required.");
      return;
    }
    setBusy(true);
    const input = {
      ...(task ? { id: task.id } : {}),
      title,
      description,
      category,
      color,
    };
    const res = task ? await updateTask(input) : await createTask(input);
    setBusy(false);
    if (res.ok) {
      toast.success(res.message);
      onDone();
      router.refresh();
    } else {
      toast.error(res.message);
    }
  }

  return (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DSA, Web Dev, Machine Learning"
              maxLength={100}
              required
            />
          </div>
          <div>
            <Label htmlFor="task-category">Category (optional)</Label>
            <Input
              id="task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Practice, Theory"
              maxLength={50}
            />
          </div>
          <div>
            <Label htmlFor="task-description">Description (optional)</Label>
            <Textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What to focus on"
              maxLength={1000}
            />
          </div>
          <div>
            <Label>Colour</Label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Task colour">
              {TASK_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={TASK_COLOR_LABELS[c]}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={cn(
                    colorClass(c),
                    "task-solid h-8 w-8 rounded-full transition",
                    color === c
                      ? "ring-2 ring-[var(--ring)] ring-offset-2 ring-offset-[var(--card)]"
                      : "opacity-80 hover:opacity-100",
                  )}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving..." : task ? "Save changes" : "Create task"}
            </Button>
          </div>
        </form>
  );
}

function TaskFormDialog({
  open,
  onOpenChange,
  task,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={task ? "Edit task" : "New task"} description="A reusable task template.">
        {open && (
          <TaskFormBody
            key={task?.id ?? "new"}
            task={task}
            onDone={() => onOpenChange(false)}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function TaskManager({ tasks }: { tasks: TaskWithCount[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<TaskWithCount | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [showArchived, setShowArchived] = React.useState(false);

  const visible = tasks.filter((t) => (showArchived ? true : !t.archived));
  const archivedCount = tasks.filter((t) => t.archived).length;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(task: Task) {
    setEditing(task);
    setFormOpen(true);
  }

  async function handleArchive(task: TaskWithCount) {
    const res = await setTaskArchived({ id: task.id, archived: !task.archived });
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
    const res = await deleteTask({ id: deleteTarget.id });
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
          <h1 className="text-2xl font-bold tracking-tight">Task library</h1>
          <p className="text-sm text-muted-foreground">
            Reusable templates. Schedule them from the planner or the schedule page.
          </p>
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
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No tasks yet. Create your first task, like &quot;DSA&quot; or &quot;Web Dev&quot;.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visible.map((task) => (
            <li key={task.id}>
              <Card className={cn(task.archived && "opacity-70")}>
                <CardContent className="flex flex-col gap-3 p-4">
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

      <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} task={editing} />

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

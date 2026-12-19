"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createTask, updateTask } from "@/app/actions/planning";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { TASK_COLORS, TASK_COLOR_LABELS, colorClass } from "@/lib/colors";
import type { Scope, TaskColor } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The fields the task form needs; works for a full Task row and a calendar entry task. */
export interface TaskFormValues {
  id: string;
  title: string;
  description: string | null;
  color: TaskColor;
  category: string | null;
}

function TaskFormBody({
  task,
  scope,
  onDone,
  onCancel,
}: {
  task: TaskFormValues | null;
  scope: Scope;
  onDone: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState(task?.title ?? "");
  const [description, setDescription] = React.useState(task?.description ?? "");
  const [category, setCategory] = React.useState(task?.category ?? "");
  const [color, setColor] = React.useState<TaskColor>(task?.color ?? "blue");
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
    const res = task ? await updateTask(scope, input) : await createTask(scope, input);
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

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  scope,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskFormValues | null;
  scope: Scope;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={task ? "Edit task" : scope === "personal" ? "New personal task" : "New task"}
        description={
          scope === "personal"
            ? "Only you can see and change this task."
            : "A reusable task template."
        }
      >
        {open && (
          <TaskFormBody
            key={task?.id ?? "new"}
            task={task}
            scope={scope}
            onDone={() => onOpenChange(false)}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

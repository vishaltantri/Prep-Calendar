"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getWeekDays, shiftWeek } from "@/lib/dates";
import { expandRecurrence } from "@/lib/recurrence";
import { normalizeUrl } from "@/lib/bulkPaste";
import {
  bulkLinkSchema,
  copyLastWeekSchema,
  entryIdSchema,
  firstError,
  linkIdSchema,
  linkSchema,
  moveEntrySchema,
  reorderLinksSchema,
  roleSchema,
  scheduleSchema,
  taskIdSchema,
  taskSchema,
} from "@/lib/validators";
import type { ActionResult } from "@/lib/types";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/admin");
  revalidatePath("/admin/week");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/users");
}

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

/* ---------------------------------- Tasks --------------------------------- */

export async function createTask(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const data = parsed.data;
  const { error } = await supabase.from("tasks").insert({
    title: data.title,
    description: data.description ?? null,
    color: data.color,
    category: data.category ?? null,
  });
  if (error) return { ok: false, message: `Could not create task: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Task created" };
}

export async function updateTask(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const { id, ...data } = parsed.data;
  if (!id) return { ok: false, message: "Missing task id" };

  const { error } = await supabase
    .from("tasks")
    .update({
      title: data.title,
      description: data.description ?? null,
      color: data.color,
      category: data.category ?? null,
    })
    .eq("id", id);
  if (error) return { ok: false, message: `Could not update task: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Task updated" };
}

export async function setTaskArchived(input: { id: string; archived: boolean }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = taskIdSchema.safeParse({ id: input?.id });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase
    .from("tasks")
    .update({ archived: Boolean(input.archived) })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, message: `Could not update task: ${error.message}` };
  revalidateAll();
  return { ok: true, message: input.archived ? "Task archived" : "Task restored" };
}

export async function deleteTask(input: { id: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase.from("tasks").delete().eq("id", parsed.data.id);
  if (error) return { ok: false, message: `Could not delete task: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Task and its scheduled entries deleted" };
}

/* -------------------------------- Scheduling ------------------------------- */

export async function scheduleTask(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { taskId, weekdays, start, end } = parsed.data;
  const dates = expandRecurrence(weekdays, start, end);
  if (dates.length === 0) {
    return { ok: false, message: "No dates match the selected weekdays in that range." };
  }

  const rows = dates.map((d) => ({ task_id: taskId, scheduled_date: d }));
  const { data, error } = await supabase
    .from("entries")
    .upsert(rows, { onConflict: "task_id,scheduled_date", ignoreDuplicates: true })
    .select("id");

  if (error) return { ok: false, message: `Could not schedule task: ${error.message}` };

  const created = data?.length ?? 0;
  const skipped = dates.length - created;
  revalidateAll();
  return {
    ok: true,
    message: `Scheduled ${created} ${created === 1 ? "entry" : "entries"}. Skipped ${skipped} already existing.`,
    created,
    skipped,
    dates,
  };
}

/* ---------------------------------- Links --------------------------------- */

export async function addLink(input: { entryId: string; title: string; url: string; type: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const entryParsed = entryIdSchema.safeParse({ entryId: input?.entryId });
  if (!entryParsed.success) return { ok: false, message: firstError(entryParsed.error) };
  const linkParsed = linkSchema.safeParse({
    title: input?.title,
    url: input?.url,
    type: input?.type,
  });
  if (!linkParsed.success) return { ok: false, message: firstError(linkParsed.error) };

  const { entryId } = entryParsed.data;
  const { data: last } = await supabase
    .from("resources")
    .select("position")
    .eq("entry_id", entryId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("resources").insert({
    entry_id: entryId,
    title: linkParsed.data.title,
    url: normalizeUrl(linkParsed.data.url)!,
    type: linkParsed.data.type,
    position: (last?.position ?? -1) + 1,
  });
  if (error) return { ok: false, message: `Could not add link: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Link added" };
}

export async function updateLink(input: { id: string; title: string; url: string; type: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = linkIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase
    .from("resources")
    .update({
      title: parsed.data.title,
      url: normalizeUrl(parsed.data.url)!,
      type: parsed.data.type,
    })
    .eq("id", parsed.data.id);
  if (error) return { ok: false, message: `Could not update link: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Link updated" };
}

export async function deleteLink(input: { id: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase.from("resources").delete().eq("id", parsed.data.id);
  if (error) return { ok: false, message: `Could not delete link: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Link deleted" };
}

export async function reorderLinks(input: { entryId: string; orderedIds: string[] }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = reorderLinksSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const results = await Promise.all(
    parsed.data.orderedIds.map((id, index) =>
      supabase
        .from("resources")
        .update({ position: index })
        .eq("id", id)
        .eq("entry_id", parsed.data.entryId),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, message: `Could not reorder links: ${failed.error.message}` };
  revalidateAll();
  return { ok: true, message: "Links reordered" };
}

/** Add one or more links to several entries at once (bulk paste or same link to all). */
export async function addLinksToEntries(input: {
  entryIds: string[];
  links: { title: string; url: string; type: string }[];
}): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = bulkLinkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { entryIds, links } = parsed.data;
  const { data: existing, error: existingError } = await supabase
    .from("resources")
    .select("entry_id, position")
    .in("entry_id", entryIds);
  if (existingError) return { ok: false, message: `Could not add links: ${existingError.message}` };

  const nextPosition: Record<string, number> = {};
  for (const id of entryIds) nextPosition[id] = 0;
  for (const row of existing ?? []) {
    nextPosition[row.entry_id] = Math.max(nextPosition[row.entry_id] ?? 0, (row.position ?? 0) + 1);
  }

  const rows = [];
  for (const entryId of entryIds) {
    for (const link of links) {
      rows.push({
        entry_id: entryId,
        title: link.title,
        url: normalizeUrl(link.url)!,
        type: link.type,
        position: nextPosition[entryId]++,
      });
    }
  }

  const { error } = await supabase.from("resources").insert(rows);
  if (error) return { ok: false, message: `Could not add links: ${error.message}` };
  revalidateAll();
  const count = rows.length;
  return {
    ok: true,
    message: `Added ${count} ${count === 1 ? "link" : "links"} to ${entryIds.length} ${entryIds.length === 1 ? "entry" : "entries"}`,
  };
}

/* ---------------------------------- Entries -------------------------------- */

export async function moveEntry(input: { entryId: string; date: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = moveEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase
    .from("entries")
    .update({ scheduled_date: parsed.data.date })
    .eq("id", parsed.data.entryId);

  if (isUniqueViolation(error)) {
    return { ok: false, message: "That task is already scheduled on that day." };
  }
  if (error) return { ok: false, message: `Could not move entry: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Entry moved" };
}

export async function deleteEntry(input: { entryId: string }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = entryIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { error } = await supabase.from("entries").delete().eq("id", parsed.data.entryId);
  if (error) return { ok: false, message: `Could not delete entry: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Entry deleted" };
}

/** Duplicate last week's entries (and optionally their links) into weekStart. */
export async function copyLastWeek(input: { weekStart: string; includeLinks: boolean }): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = copyLastWeekSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { weekStart, includeLinks } = parsed.data;
  const targetDays = getWeekDays(weekStart);
  const prevDays = getWeekDays(shiftWeek(weekStart, -1));

  const { data: prevData, error: prevError } = await supabase
    .from("entries")
    .select(
      "id, task_id, scheduled_date, note, resources ( title, url, type, position )",
    )
    .gte("scheduled_date", prevDays[0])
    .lte("scheduled_date", prevDays[6]);
  if (prevError) return { ok: false, message: `Could not read last week: ${prevError.message}` };

  type PrevRow = {
    id: string;
    task_id: string;
    scheduled_date: string;
    note: string | null;
    resources: { title: string; url: string; type: string; position: number }[] | null;
  };
  const prevEntries = (prevData ?? []) as unknown as PrevRow[];
  if (prevEntries.length === 0) {
    return { ok: false, message: "Last week has no entries to copy." };
  }

  const dayOffset = (date: string) => prevDays.indexOf(date);
  const rows = prevEntries
    .filter((e) => dayOffset(e.scheduled_date) >= 0)
    .map((e) => ({
      task_id: e.task_id,
      scheduled_date: targetDays[dayOffset(e.scheduled_date)],
      note: e.note,
    }));

  const { data: inserted, error: insertError } = await supabase
    .from("entries")
    .upsert(rows, { onConflict: "task_id,scheduled_date", ignoreDuplicates: true })
    .select("id, task_id, scheduled_date");
  if (insertError) return { ok: false, message: `Could not copy entries: ${insertError.message}` };

  const created = (inserted ?? []) as { id: string; task_id: string; scheduled_date: string }[];
  let linksCreated = 0;

  if (includeLinks && created.length > 0) {
    const newByKey = new Map<string, string>();
    for (const row of created) newByKey.set(`${row.task_id}|${row.scheduled_date}`, row.id);

    const resourceRows: {
      entry_id: string;
      title: string;
      url: string;
      type: string;
      position: number;
    }[] = [];

    for (const prev of prevEntries) {
      const offset = dayOffset(prev.scheduled_date);
      if (offset < 0) continue;
      const newId = newByKey.get(`${prev.task_id}|${targetDays[offset]}`);
      if (!newId) continue;
      const sorted = [...(prev.resources ?? [])].sort((a, b) => a.position - b.position);
      for (const res of sorted) {
        if (!normalizeUrl(res.url)) continue;
        resourceRows.push({
          entry_id: newId,
          title: res.title,
          url: res.url,
          type: res.type,
          position: res.position,
        });
      }
    }

    if (resourceRows.length > 0) {
      const { error: resError } = await supabase.from("resources").insert(resourceRows);
      if (resError) {
        revalidateAll();
        return {
          ok: true,
          message: `Copied ${created.length} entries, but links failed: ${resError.message}`,
          entriesCreated: created.length,
        };
      }
      linksCreated = resourceRows.length;
    }
  }

  const skipped = rows.length - created.length;
  revalidateAll();
  return {
    ok: true,
    message: `Copied ${created.length} ${created.length === 1 ? "entry" : "entries"}${
      includeLinks ? ` and ${linksCreated} ${linksCreated === 1 ? "link" : "links"}` : ""
    }. Skipped ${skipped} already existing.`,
    entriesCreated: created.length,
    linksCreated,
    skipped,
  };
}

/* ----------------------------------- Users --------------------------------- */

export async function setUserRole(input: { userId: string; role: "user" | "admin" }): Promise<ActionResult> {
  const { supabase, user } = await requireAdmin();
  const parsed = roleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { userId, role } = parsed.data;

  if (role === "user") {
    const { data: target } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (target?.role === "admin") {
      const { count, error: countError } = await supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");
      if (countError) return { ok: false, message: `Could not check admins: ${countError.message}` };
      if ((count ?? 0) <= 1) {
        return {
          ok: false,
          message: "You cannot demote the last admin.",
        };
      }
    }
  }

  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) return { ok: false, message: `Could not update role: ${error.message}` };

  revalidatePath("/admin/users");
  revalidatePath("/calendar");
  return {
    ok: true,
    message: role === "admin" ? "User promoted to admin" : "Admin demoted to user",
    selfDemoted: userId === user.id && role === "user",
  };
}

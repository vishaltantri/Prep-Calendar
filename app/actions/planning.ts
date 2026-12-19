"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ENABLE_PERSONAL_TASKS } from "@/lib/config";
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
  scheduleSchema,
  taskIdSchema,
  taskSchema,
} from "@/lib/validators";
import type { ActionResult, Scope } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/my-plan");
  revalidatePath("/admin");
  revalidatePath("/admin/week");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/schedule");
  revalidatePath("/admin/users");
}

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === "23505";
}

/** Keep the database's clear limit messages; add context to other errors. */
function friendlyError(prefix: string, message: string): string {
  if (message.includes("at most 20")) return message;
  return `${prefix}: ${message}`;
}

function validScope(scope: unknown): scope is Scope {
  return scope === "team" || scope === "personal";
}

/**
 * Team scope needs an admin. Personal scope only needs a logged-in user;
 * ownership is enforced by Row Level Security and explicit owner filters.
 */
async function getActor(scope: Scope) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Log in to continue." };
  if (scope === "personal") {
    if (!ENABLE_PERSONAL_TASKS) {
      return { ok: false as const, error: "Personal tasks are turned off." };
    }
  } else {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin") {
      return { ok: false as const, error: "Only admins can change team tasks." };
    }
  }
  return { ok: true as const, supabase, user };
}

function expectedOwner(scope: Scope, userId: string): string | null {
  return scope === "personal" ? userId : null;
}

function denyMessage(scope: Scope): string {
  return scope === "personal"
    ? "You can only change your own personal tasks."
    : "You can only change team tasks.";
}

async function loadTaskOwner(
  supabase: SupabaseClient,
  taskId: string,
): Promise<{ ok: true; owner: string | null } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("tasks")
    .select("owner_id")
    .eq("id", taskId)
    .maybeSingle();
  if (error) return { ok: false, message: `Could not load task: ${error.message}` };
  if (!data) return { ok: false, message: "Task not found." };
  return { ok: true, owner: (data.owner_id as string | null) ?? null };
}

async function loadEntryOwner(
  supabase: SupabaseClient,
  entryId: string,
): Promise<{ ok: true; owner: string | null } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("entries")
    .select("owner_id")
    .eq("id", entryId)
    .maybeSingle();
  if (error) return { ok: false, message: `Could not load entry: ${error.message}` };
  if (!data) return { ok: false, message: "Entry not found." };
  return { ok: true, owner: (data.owner_id as string | null) ?? null };
}

/* ---------------------------------- Tasks --------------------------------- */

export async function createTask(scope: Scope, input: unknown): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const data = parsed.data;
  const { error } = await supabase.from("tasks").insert({
    title: data.title,
    description: data.description ?? null,
    color: data.color,
    category: data.category ?? null,
    owner_id: expectedOwner(scope, user.id),
  });
  if (error) return { ok: false, message: friendlyError("Could not create task", error.message) };
  revalidateAll();
  return { ok: true, message: scope === "personal" ? "Personal task created" : "Task created" };
}

export async function updateTask(scope: Scope, input: unknown): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  const { id, ...data } = parsed.data;
  if (!id) return { ok: false, message: "Missing task id" };

  const owner = expectedOwner(scope, user.id);
  const query = supabase
    .from("tasks")
    .update({
      title: data.title,
      description: data.description ?? null,
      color: data.color,
      category: data.category ?? null,
    })
    .eq("id", id);
  const { data: updated, error } =
    owner === null
      ? await query.is("owner_id", null).select("id")
      : await query.eq("owner_id", owner).select("id");
  if (error) return { ok: false, message: `Could not update task: ${error.message}` };
  if (!updated || updated.length === 0) return { ok: false, message: denyMessage(scope) };
  revalidateAll();
  return { ok: true, message: "Task updated" };
}

export async function setTaskArchived(
  scope: Scope,
  input: { id: string; archived: boolean },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = taskIdSchema.safeParse({ id: input?.id });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const owner = expectedOwner(scope, user.id);
  const query = supabase
    .from("tasks")
    .update({ archived: Boolean(input.archived) })
    .eq("id", parsed.data.id);
  const { data: updated, error } =
    owner === null
      ? await query.is("owner_id", null).select("id")
      : await query.eq("owner_id", owner).select("id");
  if (error) return { ok: false, message: friendlyError("Could not update task", error.message) };
  if (!updated || updated.length === 0) return { ok: false, message: denyMessage(scope) };
  revalidateAll();
  return { ok: true, message: input.archived ? "Task archived" : "Task restored" };
}

export async function deleteTask(scope: Scope, input: { id: string }): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const owner = expectedOwner(scope, user.id);
  const query = supabase.from("tasks").delete().eq("id", parsed.data.id);
  const { data: deleted, error } =
    owner === null
      ? await query.is("owner_id", null).select("id")
      : await query.eq("owner_id", owner).select("id");
  if (error) return { ok: false, message: `Could not delete task: ${error.message}` };
  if (!deleted || deleted.length === 0) return { ok: false, message: denyMessage(scope) };
  revalidateAll();
  return { ok: true, message: "Task and its scheduled entries deleted" };
}

/* -------------------------------- Scheduling ------------------------------- */

export async function scheduleTask(scope: Scope, input: unknown): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { taskId, weekdays, start, end } = parsed.data;
  const owner = expectedOwner(scope, user.id);
  const task = await loadTaskOwner(supabase, taskId);
  if (!task.ok) return { ok: false, message: task.message };
  if (task.owner !== owner) return { ok: false, message: denyMessage(scope) };

  const dates = expandRecurrence(weekdays, start, end);
  if (dates.length === 0) {
    return { ok: false, message: "No dates match the selected weekdays in that range." };
  }

  const rows = dates.map((d) => ({ task_id: taskId, scheduled_date: d, owner_id: owner }));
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

export async function addLink(
  scope: Scope,
  input: { entryId: string; title: string; url: string; type: string },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const entryParsed = entryIdSchema.safeParse({ entryId: input?.entryId });
  if (!entryParsed.success) return { ok: false, message: firstError(entryParsed.error) };
  const linkParsed = linkSchema.safeParse({
    title: input?.title,
    url: input?.url,
    type: input?.type,
  });
  if (!linkParsed.success) return { ok: false, message: firstError(linkParsed.error) };

  const { entryId } = entryParsed.data;
  const entry = await loadEntryOwner(supabase, entryId);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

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
  if (error) return { ok: false, message: friendlyError("Could not add link", error.message) };
  revalidateAll();
  return { ok: true, message: "Link added" };
}

async function loadResourceEntryOwner(
  supabase: SupabaseClient,
  resourceId: string,
): Promise<{ ok: true; owner: string | null } | { ok: false; message: string }> {
  const { data, error } = await supabase
    .from("resources")
    .select("entry_id")
    .eq("id", resourceId)
    .maybeSingle();
  if (error) return { ok: false, message: `Could not load link: ${error.message}` };
  if (!data) return { ok: false, message: "Link not found." };
  return loadEntryOwner(supabase, data.entry_id as string);
}

export async function updateLink(
  scope: Scope,
  input: { id: string; title: string; url: string; type: string },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = linkIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const entry = await loadResourceEntryOwner(supabase, parsed.data.id);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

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

export async function deleteLink(scope: Scope, input: { id: string }): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const entry = await loadResourceEntryOwner(supabase, parsed.data.id);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

  const { error } = await supabase.from("resources").delete().eq("id", parsed.data.id);
  if (error) return { ok: false, message: `Could not delete link: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Link deleted" };
}

export async function reorderLinks(
  scope: Scope,
  input: { entryId: string; orderedIds: string[] },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = reorderLinksSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const entry = await loadEntryOwner(supabase, parsed.data.entryId);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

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
export async function addLinksToEntries(
  scope: Scope,
  input: {
    entryIds: string[];
    links: { title: string; url: string; type: string }[];
  },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = bulkLinkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { entryIds, links } = parsed.data;
  const owner = expectedOwner(scope, user.id);

  const { data: entryRows, error: entryError } = await supabase
    .from("entries")
    .select("id, owner_id")
    .in("id", entryIds);
  if (entryError) return { ok: false, message: `Could not add links: ${entryError.message}` };
  const found = (entryRows ?? []) as { id: string; owner_id: string | null }[];
  if (
    found.length !== entryIds.length ||
    found.some((row) => ((row.owner_id as string | null) ?? null) !== owner)
  ) {
    return { ok: false, message: denyMessage(scope) };
  }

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
  if (error) return { ok: false, message: friendlyError("Could not add links", error.message) };
  revalidateAll();
  const count = rows.length;
  return {
    ok: true,
    message: `Added ${count} ${count === 1 ? "link" : "links"} to ${entryIds.length} ${entryIds.length === 1 ? "entry" : "entries"}`,
  };
}

/* ---------------------------------- Entries -------------------------------- */

export async function moveEntry(
  scope: Scope,
  input: { entryId: string; date: string },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = moveEntrySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const entry = await loadEntryOwner(supabase, parsed.data.entryId);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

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

export async function deleteEntry(scope: Scope, input: { entryId: string }): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = entryIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const entry = await loadEntryOwner(supabase, parsed.data.entryId);
  if (!entry.ok) return { ok: false, message: entry.message };
  if (entry.owner !== expectedOwner(scope, user.id)) {
    return { ok: false, message: denyMessage(scope) };
  }

  const { error } = await supabase.from("entries").delete().eq("id", parsed.data.entryId);
  if (error) return { ok: false, message: `Could not delete entry: ${error.message}` };
  revalidateAll();
  return { ok: true, message: "Entry deleted" };
}

/** Duplicate last week's entries (and optionally their links) into weekStart. */
export async function copyLastWeek(
  scope: Scope,
  input: { weekStart: string; includeLinks: boolean },
): Promise<ActionResult> {
  if (!validScope(scope)) return { ok: false, message: "Invalid scope" };
  const actor = await getActor(scope);
  if (!actor.ok) return { ok: false, message: actor.error };
  const { supabase, user } = actor;

  const parsed = copyLastWeekSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const { weekStart, includeLinks } = parsed.data;
  const targetDays = getWeekDays(weekStart);
  const prevDays = getWeekDays(shiftWeek(weekStart, -1));
  const owner = expectedOwner(scope, user.id);

  const prevBase = supabase
    .from("entries")
    .select("id, task_id, scheduled_date, note, resources ( title, url, type, position )")
    .gte("scheduled_date", prevDays[0])
    .lte("scheduled_date", prevDays[6]);
  const { data: prevData, error: prevError } =
    owner === null
      ? await prevBase.is("owner_id", null)
      : await prevBase.eq("owner_id", owner);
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
      owner_id: owner,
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
          message: `Copied ${created.length} entries, but links failed: ${friendlyError("", resError.message)}`,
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

/** Number of scheduled entries for a task (used by delete confirmations). */
export async function getTaskEntryCount(
  input: { id: string },
): Promise<{ ok: boolean; count: number; message: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, count: 0, message: "Log in to continue." };

  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, count: 0, message: firstError(parsed.error) };

  const { count, error } = await supabase
    .from("entries")
    .select("id", { count: "exact", head: true })
    .eq("task_id", parsed.data.id);
  if (error) return { ok: false, count: 0, message: `Could not check entries: ${error.message}` };
  return { ok: true, count: count ?? 0, message: "OK" };
}

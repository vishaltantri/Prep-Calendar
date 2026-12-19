"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { roleSchema, firstError } from "@/lib/validators";
import type { ActionResult } from "@/lib/types";
import {
  addLink as addLinkAction,
  addLinksToEntries as addLinksToEntriesAction,
  copyLastWeek as copyLastWeekAction,
  createTask as createTaskAction,
  deleteEntry as deleteEntryAction,
  deleteLink as deleteLinkAction,
  deleteTask as deleteTaskAction,
  moveEntry as moveEntryAction,
  reorderLinks as reorderLinksAction,
  scheduleTask as scheduleTaskAction,
  setTaskArchived as setTaskArchivedAction,
  updateLink as updateLinkAction,
  updateTask as updateTaskAction,
} from "@/app/actions/planning";

/*
 * Team-scope wrappers. Admin components now call the shared scope-aware actions
 * in app/actions/planning.ts directly; these keep the team scope working for
 * any caller that still uses the old admin action names.
 */

export async function createTask(input: unknown): Promise<ActionResult> {
  return createTaskAction("team", input);
}
export async function updateTask(input: unknown): Promise<ActionResult> {
  return updateTaskAction("team", input);
}
export async function setTaskArchived(input: { id: string; archived: boolean }): Promise<ActionResult> {
  return setTaskArchivedAction("team", input);
}
export async function deleteTask(input: { id: string }): Promise<ActionResult> {
  return deleteTaskAction("team", input);
}
export async function scheduleTask(input: unknown): Promise<ActionResult> {
  return scheduleTaskAction("team", input);
}
export async function addLink(input: { entryId: string; title: string; url: string; type: string }): Promise<ActionResult> {
  return addLinkAction("team", input);
}
export async function updateLink(input: { id: string; title: string; url: string; type: string }): Promise<ActionResult> {
  return updateLinkAction("team", input);
}
export async function deleteLink(input: { id: string }): Promise<ActionResult> {
  return deleteLinkAction("team", input);
}
export async function reorderLinks(input: { entryId: string; orderedIds: string[] }): Promise<ActionResult> {
  return reorderLinksAction("team", input);
}
export async function addLinksToEntries(input: {
  entryIds: string[];
  links: { title: string; url: string; type: string }[];
}): Promise<ActionResult> {
  return addLinksToEntriesAction("team", input);
}
export async function moveEntry(input: { entryId: string; date: string }): Promise<ActionResult> {
  return moveEntryAction("team", input);
}
export async function deleteEntry(input: { entryId: string }): Promise<ActionResult> {
  return deleteEntryAction("team", input);
}
export async function copyLastWeek(input: { weekStart: string; includeLinks: boolean }): Promise<ActionResult> {
  return copyLastWeekAction("team", input);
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

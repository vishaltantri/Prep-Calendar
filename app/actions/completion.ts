"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { completionSchema, firstError } from "@/lib/validators";
import { todayString } from "@/lib/dates";
import { ALLOW_FUTURE_COMPLETION } from "@/lib/config";

export interface ToggleResult {
  ok: boolean;
  message: string;
  entryId?: string;
  completed?: boolean;
}

export async function toggleCompletion(input: {
  entryId: string;
  completed: boolean;
}): Promise<ToggleResult> {
  const parsed = completionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Log in to track your progress." };

  const { entryId, completed } = parsed.data;

  if (completed && !ALLOW_FUTURE_COMPLETION) {
    const { data: entry } = await supabase
      .from("entries")
      .select("scheduled_date")
      .eq("id", entryId)
      .maybeSingle();
    if (entry && entry.scheduled_date > todayString()) {
      return { ok: false, message: "You can tick this task on its scheduled day." };
    }
  }

  let error: { message: string } | null = null;
  if (completed) {
    const res = await supabase
      .from("completions")
      .upsert(
        { user_id: user.id, entry_id: entryId },
        { onConflict: "user_id,entry_id", ignoreDuplicates: true },
      );
    error = res.error;
  } else {
    const res = await supabase
      .from("completions")
      .delete()
      .eq("user_id", user.id)
      .eq("entry_id", entryId);
    error = res.error;
  }

  if (error) {
    return { ok: false, message: "Could not save your progress. Try again." };
  }

  revalidatePath("/calendar");
  revalidatePath("/");
  revalidatePath("/admin");
  return {
    ok: true,
    message: completed ? "Marked as done" : "Marked as not done",
    entryId,
    completed,
  };
}

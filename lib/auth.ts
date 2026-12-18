import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

export async function getSession() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, profile: null as Profile | null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, profile: (profile as Profile | null) ?? null };
}

/** Redirects guests to login and non-admins to the calendar. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session.user) {
    redirect("/login?next=/admin");
  }
  if (session.profile?.role !== "admin") {
    redirect("/calendar");
  }
  return { ...session, user: session.user, profile: session.profile };
}

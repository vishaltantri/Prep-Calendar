import type { CalendarScope, Scope } from "./types";

/** Reads ?scope= and falls back to "all". "mine" needs a logged-in user. */
export function normalizeCalendarScope(
  value: string | string[] | undefined,
  isLoggedIn: boolean,
): CalendarScope {
  const v = Array.isArray(value) ? value[0] : value;
  if (v === "team") return "team";
  if (v === "mine" && isLoggedIn) return "mine";
  return "all";
}

export function normalizeScope(value: unknown): Scope {
  return value === "personal" ? "personal" : "team";
}

/** A team entry has owner_id null; a personal entry has an owner. */
export function isPersonalEntry(entry: { owner_id: string | null }): boolean {
  return entry.owner_id !== null;
}

/** True when an entry belongs to the user (personal entries only). */
export function isOwnEntry(
  entry: { owner_id: string | null },
  userId: string | null,
): boolean {
  return userId !== null && entry.owner_id === userId;
}

/**
 * Kalender filter:
 *  - "all": every entry passed in (team + the user's own personal entries)
 *  - "team": only entries with owner_id null
 *  - "mine": only the logged-in user's personal entries (empty for guests)
 */
export function filterEntriesByScope<T extends { owner_id: string | null }>(
  entries: T[],
  scope: CalendarScope,
  userId: string | null,
): T[] {
  if (scope === "team") return entries.filter((e) => e.owner_id === null);
  if (scope === "mine") {
    if (!userId) return [];
    return entries.filter((e) => e.owner_id === userId);
  }
  return entries;
}

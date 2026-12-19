export type Role = "user" | "admin";

/** "team" = shared tasks managed by admins; "personal" = a user's own tasks. */
export type Scope = "team" | "personal";

/** Calendar filter stored in ?scope=. */
export type CalendarScope = "all" | "team" | "mine";

export type TaskColor =
  | "blue"
  | "green"
  | "purple"
  | "orange"
  | "pink"
  | "teal"
  | "red"
  | "yellow";

export type LinkType = "video" | "article" | "problem" | "other";

export interface Profile {
  id: string;
  display_name: string | null;
  email?: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  color: TaskColor;
  category: string | null;
  archived: boolean;
  created_at: string;
  owner_id: string | null;
}

export interface Resource {
  id: string;
  entry_id: string;
  title: string;
  url: string;
  type: LinkType;
  position: number;
}

export interface CalendarEntry {
  id: string;
  task_id: string;
  scheduled_date: string;
  note: string | null;
  owner_id: string | null;
  task: {
    id: string;
    title: string;
    description: string | null;
    color: TaskColor;
    category: string | null;
  };
  resources: Resource[];
}

export interface AdminEntry {
  id: string;
  task_id: string;
  scheduled_date: string;
  note: string | null;
  owner_id: string | null;
  task: {
    id: string;
    title: string;
    color: TaskColor;
    description: string | null;
  };
  resources: Resource[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
  [key: string]: unknown;
}

-- Prep Calendar: schema, triggers, helper functions and row level security.
-- Run this in the Supabase SQL editor, or with `supabase db push`.

-- ============================================================
-- Tables
-- ============================================================

-- Profiles mirror auth users
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  email text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- Reusable task templates
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  color text not null default 'blue',
  category text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- A task scheduled on a specific day
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  scheduled_date date not null,
  note text,
  created_at timestamptz not null default now(),
  unique (task_id, scheduled_date)
);
create index entries_scheduled_date_idx on public.entries (scheduled_date);

-- Resource links attached to an entry
create table public.resources (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  title text not null,
  url text not null check (url ~* '^https?://'),
  type text not null default 'other' check (type in ('video', 'article', 'problem', 'other')),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index resources_entry_id_position_idx on public.resources (entry_id, position);

-- Per-user completion
create table public.completions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  entry_id uuid not null references public.entries (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

-- ============================================================
-- Helper functions
-- ============================================================

-- True when the caller has the admin role. Security definer so it can read
-- profiles without triggering RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ============================================================
-- Profile creation trigger
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email, avatar_url, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    'user'
  )
  on conflict (id) do update set
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    email = coalesce(excluded.email, public.profiles.email),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- Protect role and email from self-escalation
-- ============================================================

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Logged-in users who are not admins cannot change role or email.
  -- Calls without a user (SQL editor, service role, migrations) are allowed,
  -- so the first admin can be set manually from the SQL editor.
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.email := old.email;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  return new;
end;
$$;

create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.entries enable row level security;
alter table public.resources enable row level security;
alter table public.completions enable row level security;

-- profiles: users read and update their own row; admins read all and update roles.
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'user');

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- tasks: anyone (including anonymous) can read; only admins can write.
create policy "tasks_select_all"
  on public.tasks for select
  to anon, authenticated
  using (true);

create policy "tasks_admin_insert"
  on public.tasks for insert
  to authenticated
  with check (public.is_admin());

create policy "tasks_admin_update"
  on public.tasks for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "tasks_admin_delete"
  on public.tasks for delete
  to authenticated
  using (public.is_admin());

-- entries: anyone can read; only admins can write.
create policy "entries_select_all"
  on public.entries for select
  to anon, authenticated
  using (true);

create policy "entries_admin_insert"
  on public.entries for insert
  to authenticated
  with check (public.is_admin());

create policy "entries_admin_update"
  on public.entries for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "entries_admin_delete"
  on public.entries for delete
  to authenticated
  using (public.is_admin());

-- resources: anyone can read; only admins can write.
create policy "resources_select_all"
  on public.resources for select
  to anon, authenticated
  using (true);

create policy "resources_admin_insert"
  on public.resources for insert
  to authenticated
  with check (public.is_admin());

create policy "resources_admin_update"
  on public.resources for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "resources_admin_delete"
  on public.resources for delete
  to authenticated
  using (public.is_admin());

-- completions: users manage only their own rows; admins can read all.
create policy "completions_select_own_or_admin"
  on public.completions for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "completions_insert_own"
  on public.completions for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "completions_delete_own"
  on public.completions for delete
  to authenticated
  using (user_id = auth.uid());

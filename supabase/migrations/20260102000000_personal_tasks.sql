-- Personal tasks: allow individual users to plan their own tasks alongside team tasks.
-- Run this in the Supabase SQL editor after the first migration. Safe to run once on the live database.
-- Existing tasks and entries stay team tasks (owner_id is null).

-- ============================================================
-- Columns and indexes
-- ============================================================

alter table public.tasks
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade;
alter table public.entries
  add column if not exists owner_id uuid references public.profiles (id) on delete cascade;

create index if not exists tasks_owner_id_idx on public.tasks (owner_id);
create index if not exists entries_owner_id_idx on public.entries (owner_id);
create index if not exists entries_owner_id_scheduled_date_idx on public.entries (owner_id, scheduled_date);

-- ============================================================
-- Helpers (security definer, so RLS does not recurse)
-- ============================================================

create or replace function public.task_owner_id(p_task_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select owner_id from public.tasks where id = p_task_id;
$$;

create or replace function public.entry_owner_id(p_entry_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select owner_id from public.entries where id = p_entry_id;
$$;

grant execute on function public.task_owner_id(uuid) to anon, authenticated;
grant execute on function public.entry_owner_id(uuid) to anon, authenticated;

-- ============================================================
-- Owner trigger for tasks and entries
--   * Insert by a non-admin: owner_id is forced to auth.uid().
--     So a normal user can never create a team task (owner_id null)
--     or a task owned by someone else.
--   * Update: any change of owner_id is blocked.
--   * Admins may set owner_id to null (team) or their own id (personal).
--   * Calls without a user (SQL editor, service role) are not restricted.
-- ============================================================

create or replace function public.enforce_row_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then
      new.owner_id := auth.uid();
    end if;
  else
    if new.owner_id is distinct from old.owner_id then
      raise exception 'owner_id cannot be changed';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_enforce_owner on public.tasks;
create trigger tasks_enforce_owner
  before insert or update on public.tasks
  for each row execute function public.enforce_row_owner();

drop trigger if exists entries_enforce_owner on public.entries;
create trigger entries_enforce_owner
  before insert or update on public.entries
  for each row execute function public.enforce_row_owner();

-- ============================================================
-- Limits: max 20 active personal tasks per user, max 20 links per entry
-- ============================================================

create or replace function public.enforce_personal_task_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  active_count int;
begin
  if new.owner_id is not null and not new.archived then
    select count(*) into active_count
    from public.tasks
    where owner_id = new.owner_id and not archived and id <> new.id;
    if active_count >= 20 then
      raise exception 'You can have at most 20 active personal tasks. Archive or delete one first.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_personal_limit on public.tasks;
create trigger tasks_personal_limit
  before insert or update of owner_id, archived on public.tasks
  for each row execute function public.enforce_personal_task_limit();

create or replace function public.enforce_resource_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  link_count int;
begin
  if tg_op = 'INSERT' or new.entry_id is distinct from old.entry_id then
    select count(*) into link_count
    from public.resources
    where entry_id = new.entry_id and id <> new.id;
    if link_count >= 20 then
      raise exception 'An entry can have at most 20 links.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists resources_limit on public.resources;
create trigger resources_limit
  before insert or update of entry_id on public.resources
  for each row execute function public.enforce_resource_limit();

-- ============================================================
-- Row Level Security
--   tasks, entries, resources:
--     SELECT: team rows (owner_id null) for anyone; personal rows for
--             their owner; admins can read every row (read-only).
--     INSERT/UPDATE/DELETE: team rows admin only; personal rows owner only.
--   completions:
--     SELECT: own rows; admins read all.
--     INSERT/DELETE: own rows only (and only for visible entries).
-- ============================================================

-- tasks
drop policy if exists "tasks_select_all" on public.tasks;
drop policy if exists "tasks_admin_insert" on public.tasks;
drop policy if exists "tasks_admin_update" on public.tasks;
drop policy if exists "tasks_admin_delete" on public.tasks;

create policy "tasks_select_team_own_or_admin"
  on public.tasks for select
  to anon, authenticated
  using (owner_id is null or owner_id = auth.uid() or public.is_admin());

create policy "tasks_insert_team_admin_or_own_personal"
  on public.tasks for insert
  to authenticated
  with check ((owner_id is null and public.is_admin()) or owner_id = auth.uid());

create policy "tasks_update_team_admin_or_own_personal"
  on public.tasks for update
  to authenticated
  using ((owner_id is null and public.is_admin()) or owner_id = auth.uid())
  with check ((owner_id is null and public.is_admin()) or owner_id = auth.uid());

create policy "tasks_delete_team_admin_or_own_personal"
  on public.tasks for delete
  to authenticated
  using ((owner_id is null and public.is_admin()) or owner_id = auth.uid());

-- entries
drop policy if exists "entries_select_all" on public.entries;
drop policy if exists "entries_admin_insert" on public.entries;
drop policy if exists "entries_admin_update" on public.entries;
drop policy if exists "entries_admin_delete" on public.entries;

create policy "entries_select_team_own_or_admin"
  on public.entries for select
  to anon, authenticated
  using (owner_id is null or owner_id = auth.uid() or public.is_admin());

create policy "entries_insert_team_admin_or_own_personal"
  on public.entries for insert
  to authenticated
  with check (
    (owner_id is null and public.is_admin() and public.task_owner_id(task_id) is null)
    or (owner_id = auth.uid() and public.task_owner_id(task_id) = auth.uid())
  );

create policy "entries_update_team_admin_or_own_personal"
  on public.entries for update
  to authenticated
  using (
    (owner_id is null and public.is_admin() and public.task_owner_id(task_id) is null)
    or (owner_id = auth.uid() and public.task_owner_id(task_id) = auth.uid())
  )
  with check (
    (owner_id is null and public.is_admin() and public.task_owner_id(task_id) is null)
    or (owner_id = auth.uid() and public.task_owner_id(task_id) = auth.uid())
  );

create policy "entries_delete_team_admin_or_own_personal"
  on public.entries for delete
  to authenticated
  using (
    (owner_id is null and public.is_admin())
    or (owner_id = auth.uid() and public.task_owner_id(task_id) = auth.uid())
  );

-- resources: follow the visibility and write rules of their entry
drop policy if exists "resources_select_all" on public.resources;
drop policy if exists "resources_admin_insert" on public.resources;
drop policy if exists "resources_admin_update" on public.resources;
drop policy if exists "resources_admin_delete" on public.resources;

create policy "resources_select_by_entry_visibility"
  on public.resources for select
  to anon, authenticated
  using (
    public.entry_owner_id(entry_id) is null
    or public.entry_owner_id(entry_id) = auth.uid()
    or public.is_admin()
  );

create policy "resources_insert_team_admin_or_own_personal"
  on public.resources for insert
  to authenticated
  with check (
    (public.entry_owner_id(entry_id) is null and public.is_admin())
    or public.entry_owner_id(entry_id) = auth.uid()
  );

create policy "resources_update_team_admin_or_own_personal"
  on public.resources for update
  to authenticated
  using (
    (public.entry_owner_id(entry_id) is null and public.is_admin())
    or public.entry_owner_id(entry_id) = auth.uid()
  )
  with check (
    (public.entry_owner_id(entry_id) is null and public.is_admin())
    or public.entry_owner_id(entry_id) = auth.uid()
  );

create policy "resources_delete_team_admin_or_own_personal"
  on public.resources for delete
  to authenticated
  using (
    (public.entry_owner_id(entry_id) is null and public.is_admin())
    or public.entry_owner_id(entry_id) = auth.uid()
  );

-- completions: a user can add a completion only for an entry they can see
drop policy if exists "completions_insert_own" on public.completions;
create policy "completions_insert_own"
  on public.completions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (
      public.entry_owner_id(entry_id) is null
      or public.entry_owner_id(entry_id) = auth.uid()
    )
  );

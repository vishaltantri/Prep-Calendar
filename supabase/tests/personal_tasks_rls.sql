-- Manual Row Level Security check for personal tasks.
--
-- HOW TO RUN
--   1. First run both migrations: 20260101000000_init.sql, then 20260102000000_personal_tasks.sql.
--   2. Open the Supabase SQL Editor and paste this whole file. Run it.
--   3. Every check must pass. On success the script ends with
--      "PERSONAL TASK RLS CHECKS PASSED" and no error.
--   4. The script runs inside one transaction and ends with ROLLBACK, so it
--      leaves no test users, tasks, entries, links or completions in the database.
--
-- It proves:
--   * a guest (anon) sees only team rows, and cannot write
--   * user A cannot read or change user B's personal rows
--   * a normal user cannot create a team task, or a task owned by someone else
--   * owner_id cannot be changed or spoofed (trigger blocks it)
--   * an admin can read any personal row, but cannot update or delete it
--   * links follow their entry; completions stay user-owned
--   * limits: max 20 active personal tasks, max 20 links per entry

begin;

-- ============================================================
-- Test users (the signup trigger also creates their profiles)
-- ============================================================

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'rls-test-admin@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'rls-test-a@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now()),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
   'rls-test-b@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}', '{}', now(), now())
on conflict (id) do nothing;

update public.profiles set role = 'admin'
where id = '10000000-0000-4000-8000-000000000001';

-- ============================================================
-- Seed rows as the SQL editor user (auth.uid() is null, RLS bypassed)
-- ============================================================

-- team task + entry + link
insert into public.tasks (id, title, color) values
  ('20000000-0000-4000-8000-000000000001', 'Team task', 'blue');
insert into public.entries (id, task_id, scheduled_date) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '2027-01-10');
insert into public.resources (id, entry_id, title, url, type) values
  ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
   'Team link', 'https://example.com/team', 'article');

-- A's personal task + entry + link
insert into public.tasks (id, title, color, owner_id) values
  ('20000000-0000-4000-8000-000000000011', 'A personal task', 'green',
   '10000000-0000-4000-8000-000000000002');
insert into public.entries (id, task_id, scheduled_date, owner_id) values
  ('30000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000011',
   '2027-01-11', '10000000-0000-4000-8000-000000000002');
insert into public.resources (id, entry_id, title, url, type) values
  ('40000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000011',
   'A link', 'https://example.com/a', 'article');

-- B's personal task + entry + link
insert into public.tasks (id, title, color, owner_id) values
  ('20000000-0000-4000-8000-000000000012', 'B personal task', 'purple',
   '10000000-0000-4000-8000-000000000003');
insert into public.entries (id, task_id, scheduled_date, owner_id) values
  ('30000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000012',
   '2027-01-12', '10000000-0000-4000-8000-000000000003');
insert into public.resources (id, entry_id, title, url, type) values
  ('40000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000012',
   'B link', 'https://example.com/b', 'article');

-- ============================================================
-- 1. GUEST (anon): sees only team rows, cannot write
-- ============================================================

select set_config('request.jwt.claims', '', true);
set local role anon;

do $$
declare
  cnt int;
  blocked boolean := false;
begin
  select count(*) into cnt from public.tasks;
  if cnt <> 1 then raise exception 'FAIL guest: expected 1 team task, got %', cnt; end if;
  if exists (select 1 from public.tasks where owner_id is not null) then
    raise exception 'FAIL guest: personal task is visible';
  end if;

  select count(*) into cnt from public.entries;
  if cnt <> 1 then raise exception 'FAIL guest: expected 1 team entry, got %', cnt; end if;

  select count(*) into cnt from public.resources;
  if cnt <> 1 then raise exception 'FAIL guest: expected 1 team link, got %', cnt; end if;

  begin
    insert into public.tasks (title, color) values ('Guest task', 'blue');
  exception when others then
    blocked := true;
  end;
  if not blocked then raise exception 'FAIL guest: insert into tasks was allowed'; end if;
end $$;

-- ============================================================
-- 2. USER A: no access to B's personal rows; no team or spoofed rows
-- ============================================================

reset role;
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  cnt int;
  blocked boolean := false;
  new_owner uuid;
begin
  -- Visible: team + own. Not B's.
  select count(*) into cnt from public.tasks;
  if cnt <> 2 then raise exception 'FAIL user A: expected 2 tasks (team + own), got %', cnt; end if;

  select count(*) into cnt from public.tasks
  where owner_id = '10000000-0000-4000-8000-000000000003';
  if cnt <> 0 then raise exception 'FAIL user A: can read B personal task'; end if;

  select count(*) into cnt from public.entries
  where owner_id = '10000000-0000-4000-8000-000000000003';
  if cnt <> 0 then raise exception 'FAIL user A: can read B personal entry'; end if;

  select count(*) into cnt from public.resources
  where id = '40000000-0000-4000-8000-000000000012';
  if cnt <> 0 then raise exception 'FAIL user A: can read B personal link'; end if;

  -- Cannot modify or delete B's rows.
  update public.tasks set title = 'hacked'
  where id = '20000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: updated B personal task'; end if;

  delete from public.tasks where id = '20000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: deleted B personal task'; end if;

  update public.entries set note = 'hacked'
  where id = '30000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: updated B personal entry'; end if;

  delete from public.entries where id = '30000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: deleted B personal entry'; end if;

  update public.resources set title = 'hacked'
  where id = '40000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: updated B personal link'; end if;

  delete from public.resources where id = '40000000-0000-4000-8000-000000000012';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL user A: deleted B personal link'; end if;

  -- Trying to create a team task: owner is forced to A.
  insert into public.tasks (title, color, owner_id)
  values ('A tries team', 'blue', null);
  select owner_id into new_owner from public.tasks where title = 'A tries team';
  if new_owner is distinct from '10000000-0000-4000-8000-000000000002' then
    raise exception 'FAIL user A: created a team task (owner_id = %)', new_owner;
  end if;
  select count(*) into cnt from public.tasks where owner_id is null;
  if cnt <> 1 then raise exception 'FAIL user A: team task count changed to %', cnt; end if;

  -- Trying to create a task for B: owner is forced to A.
  insert into public.tasks (title, color, owner_id)
  values ('A tries B', 'blue', '10000000-0000-4000-8000-000000000003');
  select owner_id into new_owner from public.tasks where title = 'A tries B';
  if new_owner is distinct from '10000000-0000-4000-8000-000000000002' then
    raise exception 'FAIL user A: created a task for B (owner_id = %)', new_owner;
  end if;

  -- Trying to create an entry for a team task: blocked.
  begin
    insert into public.entries (task_id, scheduled_date, owner_id)
    values ('20000000-0000-4000-8000-000000000001', '2027-02-01', null);
  exception when others then
    blocked := true;
  end;
  if not blocked then
    raise exception 'FAIL user A: created an entry for a team task';
  end if;

  -- Trying to add a link to B's entry: blocked.
  blocked := false;
  begin
    insert into public.resources (entry_id, title, url, type)
    values ('30000000-0000-4000-8000-000000000012', 'A link on B', 'https://example.com/x', 'other');
  exception when others then
    blocked := true;
  end;
  if not blocked then raise exception 'FAIL user A: added link to B entry'; end if;

  -- Completions: team and own entries allowed; B's entry blocked.
  insert into public.completions (user_id, entry_id)
  values ('10000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001');
  insert into public.completions (user_id, entry_id)
  values ('10000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000011');

  blocked := false;
  begin
    insert into public.completions (user_id, entry_id)
    values ('10000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000012');
  exception when others then
    blocked := true;
  end;
  if not blocked then raise exception 'FAIL user A: completed B entry'; end if;

  -- Spoofing another user's completion is blocked.
  blocked := false;
  begin
    insert into public.completions (user_id, entry_id)
    values ('10000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000011');
  exception when others then
    blocked := true;
  end;
  if not blocked then raise exception 'FAIL user A: inserted a completion for B'; end if;

  -- Changing owner_id (to B or to null) is blocked by the trigger.
  blocked := false;
  begin
    update public.tasks set owner_id = '10000000-0000-4000-8000-000000000003'
    where id = '20000000-0000-4000-8000-000000000011';
  exception when others then
    if sqlerrm ilike '%owner_id cannot be changed%' then blocked := true; else raise; end if;
  end;
  if not blocked then raise exception 'FAIL user A: changed owner_id to B'; end if;

  blocked := false;
  begin
    update public.tasks set owner_id = null
    where id = '20000000-0000-4000-8000-000000000011';
  exception when others then
    if sqlerrm ilike '%owner_id cannot be changed%' then blocked := true; else raise; end if;
  end;
  if not blocked then raise exception 'FAIL user A: changed owner_id to null'; end if;

  -- A can update their own personal task.
  update public.tasks set title = 'A personal task (edited)'
  where id = '20000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 1 then raise exception 'FAIL user A: could not update own task'; end if;

  -- Limit: 20 active personal tasks.
  while (select count(*) from public.tasks
         where owner_id = '10000000-0000-4000-8000-000000000002' and not archived) < 20 loop
    insert into public.tasks (title, color) values ('Limit filler', 'blue');
  end loop;
  blocked := false;
  begin
    insert into public.tasks (title, color) values ('Over limit', 'blue');
  exception when others then
    if sqlerrm ilike '%at most 20 active personal tasks%' then blocked := true; else raise; end if;
  end;
  if not blocked then raise exception 'FAIL user A: 21st active personal task was allowed'; end if;
end $$;

-- ============================================================
-- 3. ADMIN: can read every personal row, but cannot change them
-- ============================================================

reset role;
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

do $$
declare
  cnt int;
  blocked boolean := false;
  new_owner uuid;
begin
  -- Admin reads team + A + B personal rows.
  select count(*) into cnt from public.tasks where owner_id = '10000000-0000-4000-8000-000000000002';
  if cnt < 1 then raise exception 'FAIL admin: cannot read A personal tasks'; end if;
  select count(*) into cnt from public.tasks where owner_id = '10000000-0000-4000-8000-000000000003';
  if cnt <> 1 then raise exception 'FAIL admin: cannot read B personal task'; end if;
  select count(*) into cnt from public.entries where owner_id = '10000000-0000-4000-8000-000000000003';
  if cnt <> 1 then raise exception 'FAIL admin: cannot read B personal entry'; end if;
  select count(*) into cnt from public.resources
  where id = '40000000-0000-4000-8000-000000000012';
  if cnt <> 1 then raise exception 'FAIL admin: cannot read B personal link'; end if;

  -- Admin reads B's completions and A's completions.
  select count(*) into cnt from public.completions
  where user_id = '10000000-0000-4000-8000-000000000002';
  if cnt <> 2 then raise exception 'FAIL admin: cannot read A completions (got %)', cnt; end if;

  -- Admin cannot update or delete another user's personal rows.
  update public.tasks set title = 'admin edit'
  where id = '20000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: updated A personal task'; end if;

  delete from public.tasks where id = '20000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: deleted A personal task'; end if;

  update public.entries set note = 'admin edit'
  where id = '30000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: updated A personal entry'; end if;

  delete from public.entries where id = '30000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: deleted A personal entry'; end if;

  update public.resources set title = 'admin edit'
  where id = '40000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: updated A personal link'; end if;

  delete from public.resources where id = '40000000-0000-4000-8000-000000000011';
  get diagnostics cnt = row_count;
  if cnt <> 0 then raise exception 'FAIL admin: deleted A personal link'; end if;

  -- Still intact.
  select count(*) into cnt from public.tasks
  where id = '20000000-0000-4000-8000-000000000011' and title = 'A personal task (edited)';
  if cnt <> 1 then raise exception 'FAIL admin: A personal task changed'; end if;

  -- Admin cannot create a personal task owned by another user.
  blocked := false;
  begin
    insert into public.tasks (title, color, owner_id)
    values ('Admin task for A', 'blue', '10000000-0000-4000-8000-000000000002');
  exception when others then
    blocked := true;
  end;
  if not blocked then raise exception 'FAIL admin: created a task owned by A'; end if;

  -- Admin can create a team task.
  insert into public.tasks (title, color, owner_id) values ('Admin team task', 'blue', null);
  select owner_id into new_owner from public.tasks where title = 'Admin team task';
  if new_owner is not null then raise exception 'FAIL admin: team task has owner %', new_owner; end if;

  -- Limit: 20 links per entry. The team entry already has 1 link.
  while (select count(*) from public.resources
         where entry_id = '30000000-0000-4000-8000-000000000001') < 20 loop
    insert into public.resources (entry_id, title, url, type)
    values ('30000000-0000-4000-8000-000000000001', 'Filler link', 'https://example.com/f', 'other');
  end loop;
  blocked := false;
  begin
    insert into public.resources (entry_id, title, url, type)
    values ('30000000-0000-4000-8000-000000000001', 'Over limit', 'https://example.com/o', 'other');
  exception when others then
    if sqlerrm ilike '%at most 20 links%' then blocked := true; else raise; end if;
  end;
  if not blocked then raise exception 'FAIL admin: 21st link on an entry was allowed'; end if;
end $$;

-- ============================================================
-- Done. Roll back so no test data stays in the database.
-- ============================================================

reset role;
rollback;

select 'PERSONAL TASK RLS CHECKS PASSED' as result;

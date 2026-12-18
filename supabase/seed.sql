-- Sample data for local development.
-- Run after the migration, in the Supabase SQL editor or with `supabase db reset`.
-- Dates are relative to the current week (weeks start on Monday in Postgres).

insert into public.tasks (id, title, description, color, category)
values
  ('11111111-1111-4111-8111-111111111111', 'DSA', 'Daily problem solving: arrays, trees, graphs and DP.', 'blue', 'Practice'),
  ('22222222-2222-4222-8222-222222222222', 'Web Dev', 'Build projects with React, Next.js and Tailwind.', 'green', 'Project'),
  ('33333333-3333-4333-8333-333333333333', 'Machine Learning', 'Watch lectures and implement the models.', 'purple', 'Theory'),
  ('44444444-4444-4444-8444-444444444444', 'Exam Revision', 'Revise notes and solve previous year papers.', 'orange', 'Revision')
on conflict (id) do nothing;

-- This week: Monday, Wednesday, Friday
insert into public.entries (id, task_id, scheduled_date)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', date_trunc('week', current_date)::date),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', '11111111-1111-4111-8111-111111111111', date_trunc('week', current_date)::date + 2),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', '11111111-1111-4111-8111-111111111111', date_trunc('week', current_date)::date + 4),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '22222222-2222-4222-8222-222222222222', date_trunc('week', current_date)::date + 1),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', '22222222-2222-4222-8222-222222222222', date_trunc('week', current_date)::date + 3),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', '33333333-3333-4333-8333-333333333333', date_trunc('week', current_date)::date + 5),
  ('dddddddd-dddd-4ddd-8ddd-ddddddddddd1', '44444444-4444-4444-8444-444444444444', date_trunc('week', current_date)::date + 6)
on conflict (task_id, scheduled_date) do nothing;

-- Links for the first DSA entry
insert into public.resources (id, entry_id, title, url, type, position)
values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Two Sum - LeetCode', 'https://leetcode.com/problems/two-sum/', 'problem', 0),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Big-O Notation in 5 minutes', 'https://www.youtube.com/watch?v=Mo9dOqH0gKc', 'video', 1),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'Next.js App Router docs', 'https://nextjs.org/docs/app', 'article', 0),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'Gradient Descent - Wikipedia', 'https://en.wikipedia.org/wiki/Gradient_descent', 'article', 0)
on conflict (id) do nothing;

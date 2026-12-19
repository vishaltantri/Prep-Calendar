# Prep Calendar

A shared study calendar for a small group of friends. An admin schedules daily study tasks and attaches resource links (videos, articles, LeetCode problems). Everyone opens the site, sees what is due each day, opens the links, and ticks tasks off.

Built with **Next.js (App Router) + TypeScript**, **Tailwind CSS**, **Supabase** (Postgres, Auth, Row Level Security) and **date-fns**. Everything runs on free tiers: Vercel Hobby + Supabase Free.

## Features

- **Public landing page** (`/`) with today's tasks preview.
- **Calendar** (`/calendar`) — month grid with Monday week start, URL-shareable month (`?m=2027-01`), task chips, hover popover on desktop, bottom sheet on mobile, task detail drawer with links. Guests can browse; only logged-in users can mark tasks done.
- **Progress** — completion toggle with optimistic UI and rollback, weekly/monthly counts and a current streak (team tasks plus your own personal tasks).
- **Personal tasks** — logged-in users plan their own tasks at `/my-plan` (same week planner, scheduler and links), filter the calendar by All / Team / Mine (`?scope=`), and see personal tasks with a user icon and a dashed border. Guests see team tasks only. Personal rows carry an `owner_id`; an admin's calendar shows only the admin's own personal rows. Set `NEXT_PUBLIC_ENABLE_PERSONAL_TASKS=false` to hide the feature.
- **My Plan** (`/my-plan`) — personal week planner, scheduler and task library. Requires login.
- **Admin panel** (`/admin`):
  - **Weekly planner** (`/admin/week`) — 7-column week, add/edit/delete links, drag-and-drop reorder, move entries between days, bulk paste URLs, "add same link to selected entries", "copy last week".
  - **Schedule** (`/admin/schedule`) — pick a task, weekdays, date range (or "repeat for N weeks"), preview exact dates, confirm. Re-running a schedule is idempotent (no duplicates).
  - **Task library** (`/admin/tasks`) — create, edit, archive, delete tasks (with warning about affected entries).
  - **Users** (`/admin/users`) — personal task count and this week's completion % per user, a sort control, a read-only user page (`/admin/users/[id]`) with team/personal progress, the user's personal tasks and a 14-day activity list, plus promote/demote (the last admin cannot be demoted).
- Light/dark mode (system default), mobile-first layout (works at 360px), keyboard navigation on the calendar grid, ARIA labels, toasts, skeleton loaders.

## Project structure

```
app/
  (public)/page.tsx           landing
  (public)/calendar/page.tsx  calendar
  (public)/my-plan/page.tsx   personal plan (login required)
  (public)/login/page.tsx     login
  auth/callback/route.ts      OAuth + magic link callback
  auth/signout/route.ts       logout
  actions/completion.ts       toggle completion server action
  actions/planning.ts         scoped team/personal server actions (zod validated)
  admin/                      guarded admin layout + pages (incl. users/[id] detail)
  admin/actions.ts            team-scope wrappers + setUserRole
components/
  calendar/                   MonthGrid pieces, DayCell, DaySheet, TaskDrawer, ProgressCard
  admin/                      WeekPlanner, ScheduleForm, LinkEditor, BulkPasteDialog, TaskManager, TaskForm, UserTable, PersonalTasksTable, UserRoleControl
  personal/                   MyPlanView
  ui/                         shadcn-style components
lib/
  supabase/                   browser, server and middleware clients
  dates.ts                    month/week helpers, time zone config
  recurrence.ts               weekday + date-range expansion
  streak.ts                   streak calculation
  progress.ts                 week/month/overall completion rate + streak, split team/personal
  scope.ts                    scope helpers (calendar filter, entry ownership)
  linkType.ts                 domain to link type detection
  bulkPaste.ts                bulk paste parsing + URL validation
  validators.ts               zod schemas
  config.ts                   app constants (time zone, week start, future completion flag)
supabase/
  migrations/20260101000000_init.sql   tables, triggers, is_admin(), RLS policies
  migrations/20260102000000_personal_tasks.sql  personal tasks: owner_id, RLS, triggers, limits
  tests/personal_tasks_rls.sql         manual RLS check script (Supabase SQL Editor)
  seed.sql                             sample data
tests/                        unit tests (recurrence, streak, dates, links, progress/scope)
```

## Local setup

Requirements: Node.js 20+, npm, and a free Supabase project (no credit card needed).

```bash
npm install
cp .env.example .env.local
# Fill in the values described below, then:
npm run dev
```

Open http://localhost:3000.

### Option A: Run Supabase locally (no cloud account needed)

If you have Docker, the Supabase CLI can run the whole backend on your machine:

```bash
npx supabase start          # first run downloads Docker images
npx supabase db reset       # applies supabase/migrations and supabase/seed.sql
npx supabase status -o env  # prints API_URL and ANON_KEY
```

Put those two values into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then run `npm run dev`. Local Studio is at http://127.0.0.1:54323 and the email catcher (for magic links) is at http://127.0.0.1:54324. After you sign in once, promote yourself with:

```bash
docker exec -i supabase_db_PrepCalender psql -U postgres -d postgres \
  -c "update profiles set role = 'admin' where email = 'you@example.com';"
```

### Option B: Use a free Supabase cloud project

Follow steps 1 to 4 below.

### 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project on the Free plan.
2. In **Project Settings → API**, copy the **Project URL** and the **anon public** key into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_APP_TIMEZONE=Asia/Kolkata
NEXT_PUBLIC_GITHUB_URL=https://github.com/your-username/prep-calendar
```

> Never put the Supabase **service role key** in `.env.local` or in any `NEXT_PUBLIC_` variable. This app does not need it.

### 2. Run the migration

Open the Supabase **SQL Editor**, paste the contents of `supabase/migrations/20260101000000_init.sql`, and run it. This creates the tables, the profile trigger, the `is_admin()` helper, the role-protection trigger and all Row Level Security policies.

Then run `supabase/migrations/20260102000000_personal_tasks.sql` the same way. It adds `owner_id` to `tasks` and `entries`, triggers that enforce ownership and limits, and the updated RLS policies. Existing rows stay team tasks. It is safe to run once on a live database.

Optional: run `supabase/seed.sql` afterwards to add sample tasks, entries and links.

Optional security check: run `supabase/tests/personal_tasks_rls.sql` in the SQL Editor. It runs in a transaction and rolls back, so it leaves no data. It must end with `PERSONAL TASK RLS CHECKS PASSED`. It also checks the task and link limits; the Next.js unit tests are separate.

### 3. Set up Auth

In **Authentication → URL Configuration**:

- Site URL: `http://localhost:3000` (later also add your Vercel domain)
- Redirect URLs: add `http://localhost:3000/auth/callback` (and later `https://your-app.vercel.app/auth/callback`)

**Email magic link**: enabled by default under **Authentication → Providers → Email**. The default email template works with the callback route (`/auth/callback`). If you customise the magic link template, point it at `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email` (the callback handles both `code` and `token_hash` flows).

**Google login**:

1. In the [Google Cloud Console](https://console.cloud.google.com/) create an OAuth client (Web application).
2. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
3. Paste the Client ID and Client Secret into **Supabase → Authentication → Providers → Google** and enable it.

### 4. Make yourself an admin

Sign in once with Google or email. Find your user id in the Supabase dashboard (**Authentication → Users** or `select id from profiles`), then run in the SQL editor:

```sql
update profiles set role = 'admin' where id = '<your-user-id>';
```

After that, admins can promote other users from `/admin/users`.

## Scripts

```bash
npm run dev        # start the dev server
npm run build      # production build
npm run start      # run the production build
npm run typecheck  # TypeScript check
npm run lint       # ESLint
npm run test       # unit tests (vitest)
npm run format     # Prettier
```

## Configuration

All in `lib/config.ts`:

- `APP_TIMEZONE` (env `NEXT_PUBLIC_APP_TIMEZONE`, default `Asia/Kolkata`) — used to compute "today", so the highlighted day is right in India even when the server runs in UTC.
- `WEEK_START` — `1` (Monday). Change to `0` for Sunday.
- `ALLOW_FUTURE_COMPLETION` — `true` by default. Set to `false` to only allow ticking tasks on or before their scheduled day.
- `GITHUB_URL` (env `NEXT_PUBLIC_GITHUB_URL`) — footer link.
- `ENABLE_PERSONAL_TASKS` (env `NEXT_PUBLIC_ENABLE_PERSONAL_TASKS`, default `true`) — set to `false` to hide personal tasks (calendar filter, `/my-plan`, My Plan link, personal actions).
- `MAX_ACTIVE_PERSONAL_TASKS = 20` and `MAX_RESOURCES_PER_ENTRY = 20` — the database enforces the same limits with clear error messages (see the personal tasks migration).

Task colours are a fixed palette of 8 (`blue`, `green`, `purple`, `orange`, `pink`, `teal`, `red`, `yellow`) defined as CSS variables in `app/globals.css` for both light and dark mode.

## Data model and security

- Tables: `profiles`, `tasks`, `entries`, `resources`, `completions`.
- RLS is enabled on every table.
  - Team rows have `owner_id is null`; personal rows have `owner_id` set to their owner.
  - `tasks`, `entries`, `resources`: team rows are readable by anyone (including anonymous); personal rows are readable by their owner and by admins (read-only). Team writes are admin only; personal writes are owner only. An admin can never update or delete another user's personal rows. Resources follow the write and read rules of their entry.
  - Triggers on `tasks` and `entries`: an insert by a non-admin forces `owner_id = auth.uid()` (so a normal user can never make a team task or a task owned by someone else); an update can never change `owner_id`.
  - Limits (triggers, clear messages): at most 20 active personal tasks per user; at most 20 links per entry.
  - `profiles`: users read/update their own row; admins read all and change roles. A trigger prevents non-admins from changing `role` or `email` on their own row.
  - `completions`: users select/insert/delete only their own rows (and only for entries they can see); admins can select all (for the Users page).
- `/admin/*` is also guarded in `middleware.ts` and in the admin layout on the server; non-admins are redirected.
- Note: `profiles` has an extra `email` column (filled by the signup trigger) so the Users page can show each user's email. It is not editable by users.

## Deploy on free tiers (Vercel + Supabase)

1. Push this repository to GitHub.
2. In Supabase: run both migrations in order (step 2), enable Google/email auth, and set **Site URL** and **Redirect URLs** to your Vercel domain plus `https://your-app.vercel.app/auth/callback`.
3. In [Vercel](https://vercel.com) (Hobby plan), import the repo and add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_TIMEZONE` (default `Asia/Kolkata`)
   - `NEXT_PUBLIC_ENABLE_PERSONAL_TASKS` (optional, default `true`)
   - `NEXT_PUBLIC_GITHUB_URL` (optional)
4. Deploy. Sign in once, then promote yourself with the SQL from step 4.
5. Confirm no paid services are used: Vercel Hobby, Supabase Free, Google OAuth (free).

### Keep the Supabase project awake

Free Supabase projects pause after about a week without activity. Open the site at least once a week, or use the included GitHub Action (`.github/workflows/keepalive.yml`): add a repository variable `SITE_URL` (for example `https://your-app.vercel.app`) under **Settings → Secrets and variables → Actions → Variables**. The workflow requests the homepage every 3 days.

## Out of scope for v1

Email/WhatsApp/Telegram reminders, leaderboard, comments, tags and filters, CSV import/export, PWA push notifications.

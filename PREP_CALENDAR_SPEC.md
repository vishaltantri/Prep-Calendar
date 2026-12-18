# Prep Calendar: Build Spec for Coding Agent

*Hand this whole document to your coding agent. It is written as instructions to the agent.*

## 1. Project overview

Build **Prep Calendar**, a website for a small group of friends preparing together for anything: DSA, web development, app development, machine learning, exams, and more. An admin schedules daily study tasks on a monthly calendar and attaches resource links (videos, articles, LeetCode problems). Everyone else opens the site, sees what is due each day, opens the links, and ticks tasks off.

**Problem it solves:** the admin currently sends links by message every day and people miss them. The site becomes the single place for "what do I do today".

**Hard constraints**

- Everything must run on **free tiers only**. No paid services, no credit card required.
- Good, modern UI that works well on phones, since most friends will open it from a chat link.
- Small scale: roughly 5 to 50 users. Optimize for simplicity over scale.

## 2. Roles and access

| Role | Can do |
|---|---|
| **Guest** (not logged in) | View landing page, browse the calendar, see tasks and links. Cannot mark tasks done. A gentle prompt says "Log in to track your progress". |
| **User** (logged in) | Everything a guest can, plus mark tasks done or undone, see personal progress and streak. |
| **Admin** | Everything a user can, plus the admin panel: create tasks, schedule them, manage links, manage other admins. |

The first admin is set manually by editing the `profiles.role` column in the database. After that, admins can promote other users from the admin panel.

## 3. Recommended tech stack (free tier)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) with TypeScript** | One codebase for pages and server logic, first-class Vercel support. |
| Styling | **Tailwind CSS + shadcn/ui** | Clean, accessible components and fast to make look polished. |
| Database and auth | **Supabase** (Postgres + Auth + Row Level Security) | Free tier covers this app easily. Gives login (Google and email), database, and security rules in one place. |
| Hosting | **Vercel (Hobby plan)** | Free, automatic deploys from GitHub, no cold-start sleep. |
| Dates | **date-fns** | Lightweight and reliable for calendar maths. |
| Icons | **lucide-react** | Matches shadcn/ui. |

**Why not Render free tier?** Render's free web services go to sleep after inactivity, so the first visitor waits a long time. Its free Postgres database has historically expired after a limited period. Vercel plus Supabase avoids both problems. Free-tier limits change over time, so the agent should verify current limits on the Vercel and Supabase pricing pages before starting.

**Supabase note:** free projects pause after about a week of inactivity. Mention in the README that the admin should open the site at least once a week, or set up a free uptime pinger (for example a scheduled GitHub Action that requests the homepage every few days).

## 4. Features

### 4.1 Public pages

1. **Landing page (`/`)**
   - Hero: short headline, one-line description, "View Calendar" button and "Log in" button.
   - A "Today's tasks" preview strip showing today's scheduled tasks, visible without login.
   - Three short feature highlights (daily tasks, all resources in one place, track your progress).
   - Footer with a link to the GitHub repo.
2. **Calendar page (`/calendar`)**, accessible to everyone. See section 4.2.
3. **Login page (`/login`)** with "Continue with Google" and email magic link.

### 4.2 Calendar (core feature)

- **Month grid** with weekday headers, previous and next month buttons, a "Today" button, and a month/year label. Weeks start on Monday (make this a single config constant).
- Selected month lives in the URL (`/calendar?m=2027-01`) so it can be shared and bookmarked.
- **Each day cell** shows up to 2 task chips. Each chip has the task's colour, a short title, and a check icon if the logged-in user completed it. If a day has more than 2 tasks, show "+N more".
- **Today** is clearly highlighted. Days outside the current month are dimmed.
- **Interaction (desktop):** hovering a day shows a popover listing that day's tasks (title and number of links). Clicking a task chip opens the **task detail panel**.
- **Interaction (mobile):** tapping a day opens a bottom sheet listing that day's tasks. Tapping a task opens the detail panel. Hover is not available on touch, so do not rely on it.
- **Task detail panel** (side drawer on desktop, full-height sheet on mobile):
  - Task title, date, and optional description or notes.
  - List of all resource links added by the admin. Each link shows a title, a type icon (video, article, problem, other), and the domain name. Links open in a new tab with `rel="noopener noreferrer"`.
  - A **"Mark as done"** toggle. For guests, show a disabled toggle with a "Log in to track progress" hint.
- **Loading and empty states:** skeleton loaders while data loads, and a friendly message for days with no tasks.

### 4.3 Progress tracking (logged-in users)

- Toggle completion on any task occurrence, with optimistic UI and rollback on error.
- A small progress card on the calendar page showing: completed this week, completed this month, and current streak (consecutive days where every scheduled task was done).
- Completion should be allowed for past and today's tasks. Future tasks can be ticked too, but make this a single config flag.

### 4.4 Admin panel (`/admin`, admin role only)

The admin's main workflow is a **weekly planning session on Sunday**. Design the panel around that.

1. **Tasks library (`/admin/tasks`)**
   - Create, edit, archive tasks. Fields: title (for example "DSA", "Web Dev", "Machine Learning", "Exam Revision"), optional description, colour (from a fixed palette), and optional category.
   - A task is a reusable template, not tied to a date.
2. **Schedule a task (`/admin/schedule`)**
   - Pick a task.
   - Pick weekdays with toggle buttons (Mon to Sun), for example Mon, Wed, Fri.
   - Pick a date range (default: the coming week, Monday to Sunday). Use "repeat for N weeks" as a shortcut.
   - Preview the exact dates that will be created before confirming.
   - On confirm, create one **scheduled entry** per matching date. Skip dates that already have an entry for that task, and report how many were created and skipped.
3. **Weekly planner (`/admin/week`)**, the main screen
   - Shows one week as 7 columns (stacked on mobile) with navigation to previous and next week.
   - Each day lists its scheduled entries. For each entry the admin can: add links, edit or delete links, reorder links by drag and drop, move the entry to another day, or delete the entry.
   - **"Add the same links to all" shortcut:** select several entries of the same task in the week (for example Mon, Wed, Fri) and add a link once to all of them.
   - **Bulk paste:** a text area where the admin pastes many URLs (one per line, optionally `Title | URL`) and they are added as links in one go. Auto-detect the type from the domain (youtube.com means video, leetcode.com means problem, and so on) and let the admin change it.
   - **"Copy last week" button:** duplicate last week's entries (tasks and days only, optionally links) into the selected week as a starting point.
4. **Link rules:** validate that URLs start with `http://` or `https://`. Reject `javascript:` and other schemes. Trim whitespace.
5. **Users page (`/admin/users`)**: list users with name, email, role, and completion count. Promote or demote admins. An admin cannot demote themselves if they are the last admin.
6. All destructive actions (delete task, delete entry) need a confirmation dialog. Deleting a task that has scheduled entries must warn about how many entries will be removed.

## 5. Data model

Use Supabase Postgres. Dates are stored as `date` (no time zone). The app treats all dates as a single configured time zone, default `Asia/Kolkata`, defined in one config constant.

```sql
-- Profiles mirror auth users
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

-- Reusable task templates
create table tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  color text not null default 'blue',
  category text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- A task scheduled on a specific day
create table entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  scheduled_date date not null,
  note text,
  created_at timestamptz not null default now(),
  unique (task_id, scheduled_date)
);
create index on entries (scheduled_date);

-- Resource links attached to an entry
create table resources (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references entries on delete cascade,
  title text not null,
  url text not null check (url ~* '^https?://'),
  type text not null default 'other' check (type in ('video','article','problem','other')),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on resources (entry_id, position);

-- Per-user completion
create table completions (
  user_id uuid not null references profiles on delete cascade,
  entry_id uuid not null references entries on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);
```

**Trigger:** create a `profiles` row automatically when a new auth user signs up.

### Row Level Security

Enable RLS on every table.

- `tasks`, `entries`, `resources`: **anyone (including anonymous) can select**. Only admins can insert, update, delete.
- `profiles`: users can read and update their own row (but never change their own `role`). Admins can read all rows and update roles.
- `completions`: a user can select, insert, and delete only rows where `user_id = auth.uid()`. Admins can select all (for the users page).
- Implement an `is_admin()` SQL helper (security definer) that checks the caller's profile role, and use it in the policies.

Important: **security must be enforced by RLS, not only by hiding buttons in the UI.** Admin routes must also be protected on the server (middleware or server-side checks) and redirect non-admins.

## 6. Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Landing page |
| `/calendar` | public | Monthly calendar |
| `/login` | public | Login |
| `/auth/callback` | public | OAuth and magic-link callback |
| `/admin` | admin | Dashboard with shortcuts and this week's summary |
| `/admin/week` | admin | Weekly planner (main workflow) |
| `/admin/schedule` | admin | Schedule a task on weekdays |
| `/admin/tasks` | admin | Task library |
| `/admin/users` | admin | User and role management |

## 7. UI and design requirements

The user may share a UI reference. If one is provided, follow it. Otherwise use the direction below.

- **Overall feel:** clean, modern, calm. Think a well-designed productivity app. Generous whitespace, rounded corners (`rounded-xl`), soft shadows, subtle borders.
- **Theme:** light and dark mode with a toggle, defaulting to the system setting. Define colours as CSS variables so both themes stay consistent.
- **Typography:** one clean sans-serif (Inter or Geist), clear hierarchy, readable sizes on mobile.
- **Task colours:** a fixed palette of 8 colours (blue, green, purple, orange, pink, teal, red, yellow). Chips use a soft tinted background with a stronger text colour. Check contrast in both themes.
- **Motion:** subtle only (drawer slide, popover fade, check animation). Respect `prefers-reduced-motion`.
- **Responsive:** design mobile first. Calendar cells must stay readable at 360px width: on small screens show coloured dots instead of text chips, and open the day sheet on tap.
- **Accessibility:** full keyboard navigation of the calendar grid, visible focus rings, proper ARIA labels (for example "January 5, 2 tasks"), and WCAG AA contrast.
- **Feedback:** toasts for success and error, skeleton loaders, optimistic updates for completion toggles.

## 8. Suggested project structure

```
/app
  /(public)/page.tsx            landing
  /calendar/page.tsx
  /login/page.tsx
  /auth/callback/route.ts
  /admin/...                    layout.tsx guards the admin role
/components
  /calendar   MonthGrid, DayCell, TaskChip, DayPopover, DaySheet, TaskDrawer
  /admin      WeekPlanner, ScheduleForm, LinkEditor, BulkPasteDialog, TaskForm
  /ui         shadcn components
/lib
  supabase/   browser client, server client, middleware helper
  dates.ts    week and month helpers, time zone config
  recurrence.ts   weekday and date-range expansion
  linkType.ts     domain to link type detection
  validators.ts   zod schemas
/supabase
  migrations/   SQL files for tables, RLS, triggers
  seed.sql      sample data for development
```

Use **zod** for input validation on every server action and API route. Prefer **server actions or route handlers** for admin mutations, and read public data with server components for fast first load.

## 9. Key logic to implement carefully

1. **Recurrence expansion** (`recurrence.ts`): given weekdays `[1,3,5]`, a start date and an end date, return all matching dates. Write unit tests, including month and year boundaries and a single-day range.
2. **Month grid:** compute the visible range (the 6-week grid including leading and trailing days) and fetch all entries, resources count, and the user's completions for that range in one or two queries. Avoid one query per day.
3. **Idempotent scheduling:** re-running the same schedule must not create duplicates (the `unique (task_id, scheduled_date)` constraint plus `on conflict do nothing`).
4. **Streak calculation:** count back from today through days that have at least one entry and where all entries are completed. Days with no entries neither break nor extend the streak.
5. **Time zone:** compute "today" in the configured time zone, not the server's UTC date, otherwise the highlighted day will be wrong for part of the day in India.

## 10. Build phases

Build and commit in this order. Each phase should end in a working, runnable state.

1. **Setup:** Next.js with TypeScript, Tailwind, shadcn/ui, ESLint, Prettier. Create the Supabase project and `.env.local`. Add a README with setup steps.
2. **Database:** write migrations for the schema, the profile trigger, `is_admin()`, and all RLS policies. Add seed data.
3. **Auth:** Supabase Auth with Google and email magic link, session handling in middleware, login page, logout, profile creation.
4. **Calendar (read-only):** month grid, navigation, chips, popover, day sheet, task drawer with links, all working for guests.
5. **Admin basics:** admin guard, task library CRUD.
6. **Scheduling and weekly planner:** schedule form with preview, planner view, link CRUD with drag-and-drop ordering, bulk paste, copy last week.
7. **Progress:** completion toggle, progress card, streak.
8. **Users page and polish:** role management, dark mode, loading and empty states, accessibility pass, mobile pass.
9. **Testing and deploy:** unit tests for recurrence and streak logic, a basic end-to-end test of the guest and admin flows, then deploy.

## 11. Deployment (free tier)

1. Push the code to a GitHub repository.
2. Create a **Supabase** free project. Run the migrations from `/supabase/migrations` (SQL editor or Supabase CLI). Enable the Google provider and email auth, and set the site URL and redirect URLs to the Vercel domain and `http://localhost:3000`.
3. Create a Google OAuth client (Google Cloud Console, free) and paste its client ID and secret into Supabase.
4. Import the repository into **Vercel** (Hobby plan). Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_TIMEZONE` (default `Asia/Kolkata`)
5. Deploy. Sign in once, then promote yourself to admin by running in the Supabase SQL editor:
   `update profiles set role = 'admin' where id = '<your user id>';`
6. Never expose the Supabase **service role key** in the browser or in `NEXT_PUBLIC_` variables. The app should not need it at all.
7. Optionally add a scheduled GitHub Action to ping the site every few days so the free Supabase project does not pause.

The agent should document these steps clearly in the README.

## 12. Acceptance criteria

The project is done when all of these are true:

- [ ] A guest can open the landing page and the calendar and see tasks and links without logging in.
- [ ] A guest cannot mark tasks done and sees a prompt to log in.
- [ ] A user can log in with Google or email and mark tasks done and undone, and the state persists across devices.
- [ ] A non-admin visiting `/admin` is redirected, and direct database writes to admin tables are rejected by RLS.
- [ ] An admin can create a task, schedule it on Mon, Wed, Fri for the coming week, and see a preview of the exact dates first.
- [ ] An admin can add, edit, reorder, and delete links per entry, add one link to several entries at once, and bulk paste links.
- [ ] Re-running the same schedule creates no duplicates.
- [ ] Hovering a day on desktop shows its tasks, and tapping a day on mobile opens a sheet. Clicking a task shows all its links.
- [ ] "Today" is correct in the configured time zone.
- [ ] The UI works at 360px width, supports dark mode, and is keyboard accessible.
- [ ] The app is deployed on Vercel and Supabase free tiers with no paid services.
- [ ] README explains local setup, environment variables, how to become admin, and deployment.

## 13. Out of scope for version 1 (possible later)

- Email or WhatsApp or Telegram reminders for the day's tasks.
- Leaderboard comparing friends' progress.
- Comments or discussion under a task.
- Difficulty tags, topic tags, and filtering.
- Export or import of schedules (CSV).
- Installable PWA with push notifications.

## 14. Assumptions made (change if needed)

- Guests are read-only. Progress tracking requires login.
- Links belong to a scheduled entry (a task on a specific day), so Monday's and Wednesday's tasks of the same name can have different links. The "add to all" shortcut covers the case where they are the same.
- Weeks start on Monday and times use `Asia/Kolkata`.
- One shared calendar for the whole group (no separate groups or workspaces).

If anything in the repository or the user's instructions conflicts with this spec, ask before changing the data model or the security rules.

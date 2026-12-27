# Dayflow — Team Tasks, Time-Blocking & Accountability

Role-based task management for teams, with an Apple-style Liquid-Glass UI. Admins create roles and assign work, members plan their day, submit their work, and explain any delay. Your AI agent gets notified the moment something happens.

**Stack:** Next.js 16 · React 19 · TypeScript (strict) · Tailwind CSS v4 · Framer Motion · dnd-kit · cmdk · Zustand · Supabase (Postgres, Auth, Realtime, Storage, pg_cron, pg_net)

## How it works

| Who | What they do |
|---|---|
| **Admin** | Creates the workspace, roles (Designer, Developer, …) and invite links; manages people; sets up AI-agent webhooks. Everything a manager can do. |
| **Manager** | Creates tasks for a **role** (anyone in it can take it) or a **person**, with deadline, priority, review and repeat settings. Reviews submissions, approves or sends back with notes, approves/declines requests for more time. Sees the dashboard. |
| **Member** | Sees their tasks and the ones open to their role, takes tasks, plans them on the day timeline, submits work (note, links, files) and asks for more time before the deadline. |

**Task lifecycle:** To do → In progress → Submitted (awaiting review) → Done, or Changes requested → rework → resubmit.

**Accountability:** submitting after the deadline is blocked until the member picks a reason category and writes what happened (at least 10 characters), enforced in the database. Every late submission and every overdue task shows up on the dashboard and in the CSV export, per role and per person.

**Proactive:** a database job runs every 5 minutes. It sends "due soon" reminders, flags overdue tasks to the assignee and managers, and creates today's copy of repeating tasks. Notifications arrive instantly over Supabase Realtime, both in the app and as system notifications.

## AI agent / automation webhooks

Settings → **AI agent & automations** (admins). Add an `https://` URL and pick events. Dayflow's database calls it server-side via `pg_net`, so it works even when nobody has the app open.

Events: `task.created`, `task.assigned`, `task.available`, `task.claimed`, `task.started`, `task.due_soon`, `task.overdue`, `task.submitted`, `task.approved`, `task.changes_requested`, `task.deadline_changed`, `extension.requested|approved|rejected`, `member.joined`.

```
POST <your URL>
Authorization: Bearer <webhook secret>
X-Dayflow-Event: task.created
{ "event": "...", "occurred_at": "...", "workspace": {...}, "task": { "id", "title", "status", "priority", "due_at", "role", "assignee", "url" }, "actor": {...}, "data": {...} }
```

Point it at n8n / Make / Zapier / a Slack or WhatsApp bot / your own agent to message people the moment a task is assigned or goes overdue.

## Setup

The app ships with the public Supabase URL and publishable key of the `dayflow` project (safe in the browser; every table is protected by row-level security), so it deploys with no env vars. To use another project, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and run `supabase/migrations/*.sql` in its SQL editor.

```bash
npm install
npm run dev          # http://localhost:3000
npm run check        # typecheck + lint + tests + build
```

First person to sign up → **Create a workspace** (becomes admin) → Team → add roles → create an invite link per role → send it. People sign up from the link and land in the right role.

Auth: email + password. Email confirmation is off so teammates can join instantly (joining still needs an invite). Turn it on in Supabase → Auth → Providers once custom SMTP is set up.

## Project structure

```
supabase/migrations/   schema, RLS, RPCs, triggers, cron, storage, realtime
src/lib/supabase.ts    client
src/store/             session (auth, workspaces), data (workspace data + realtime), ui, settings, toasts
src/components/
  auth/                sign in / sign up / reset, onboarding (create or join)
  today/               day timeline: drag tasks to plan, resize, deadline markers
  tasks/               my tasks, task detail + activity, submit (late reason), more-time request, task form
  admin/               dashboard, board, review queue, team (people, roles, invites)
  settings/            settings, AI-agent webhooks
  shell/               app shell, sidebar, header, mobile tab bar, notifications
```

## Notes

- Reminders when the app is closed come through the webhook → your agent/messaging tool. Web Push can be added later.
- Times are shown in each person's local time; repeating tasks use the workspace timezone (Settings → Workspace).
- "Work days" (for repeating tasks) are set per workspace, default Sunday–Thursday.

# Dayflow — Daily Planner & Time-Blocking

A local-first daily task manager and time-blocking scheduler with an Apple-style Liquid-Glass UI. Installable as a PWA.

**Stack:** Next.js 16 (App Router, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Framer Motion · dnd-kit · cmdk · Zustand · Lucide

## Features

- **Day timeline** (24h, 15-min snapping): drag blocks to move them, drag the bottom edge to resize, click an empty slot to create a task, live "now" line, side-by-side layout for overlaps, red outline on conflicts.
- **Anytime / Inbox**: unscheduled tasks. Drag one onto the timeline to schedule it, drag a block back to unschedule it, drag to reorder. Unfinished tasks from earlier days carry over into today.
- **Week view**: 7 day columns. Drag one-off tasks between days, see progress per day.
- **Quick add** (inline and in ⌘K): `Gym tomorrow 7am 45m #health !high`, `Standup 9:30-9:45 weekdays #work`, `Deep work 2-4pm #deep`.
- **Command palette** (⌘K / Ctrl+K): create, search tasks, navigate, switch theme, export.
- **Recurring tasks**: daily or work days (configurable, e.g. Sun–Thu), optional end date, **per-day completion**, delete one day or the whole series.
- **Reminders**: 5/10/15 min before, shown in the app and as system notifications.
- **Themes**: light, dark, or system (no flash on load).
- **Settings**: 12/24h time, week start (Sat/Sun/Mon), work days, categories (rename, recolor, add, delete), JSON export/import, clear data.
- **PWA**: manifest, icons (incl. maskable + Apple touch), offline app shell via service worker, "New task" shortcut.
- **Keyboard**: `N` new · `T` today · `D/W/I` views · `←/→` prev/next · `,` settings · `Esc` close.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

Scripts: `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` · `npm run check` (all four)

Requires Node ≥ 20.9.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel: **Add New → Project → Import** the repo. The framework is detected as Next.js; no settings or `vercel.json` needed.
3. Deploy. The app is fully static, so it works on the free plan.

## Project structure

```
src/
  app/            layout (theme script, metadata), page, manifest.ts, icon
  components/
    day/          DayView (dnd context), Timeline, TimelineBlock, InboxPanel, DaySummary
    week/         WeekView
    inbox/        InboxView
    editor/       TaskEditor sheet
    palette/      CommandPalette (cmdk)
    settings/     SettingsSheet, backup helpers
    shell/        AppShell, Sidebar, Header, BottomTabBar, MiniCalendar, Logo
    ui/           Checkbox, Sheet, Segmented, ProgressRing, Toaster
  hooks/          useNow, useHydrated, useReminders, useHotkeys, useThemeSync, useMediaQuery
  lib/            time, recurrence, conflicts, quick-add (+ tests)
  store/          tasks, settings, ui, toasts (Zustand) + adapters/storage.ts
  types/task.ts   data model
public/           sw.js, icons/
```

## Data & persistence

All data lives in `localStorage` through Zustand's `persist` middleware. Components only talk to the stores. To move to Supabase/PostgreSQL, implement Zustand's `StateStorage` interface in `src/store/adapters/storage.ts` (or replace the store actions with API calls) — no component changes needed. Every task has `createdAt`/`updatedAt` for future sync.

Stores use `skipHydration` and rehydrate on the client, so server HTML stays deterministic and there are no hydration mismatches.

## Notes & limits

- **Reminders** work while the app is open (tab or installed PWA). True background push when the app is closed needs a push server (Web Push + VAPID keys) — a natural next step once there's a backend.
- On iPhone, notifications need the app to be added to the Home Screen (iOS 16.4+).
- Tasks can't cross midnight; `24:00` means end of day.
- Moving a recurring block moves the whole series' time.

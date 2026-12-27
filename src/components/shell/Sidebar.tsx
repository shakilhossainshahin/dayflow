"use client";

import { motion } from "framer-motion";
import { CalendarDays, CalendarRange, Inbox, Settings } from "lucide-react";
import { useMemo } from "react";
import { occurrencesOn } from "@/lib/recurrence";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { useUI, type View } from "@/store/ui";
import { cn } from "@/lib/cn";
import { MiniCalendar } from "./MiniCalendar";
import { Logo } from "./Logo";

const NAV: { view: View; label: string; icon: typeof CalendarDays; key: string }[] = [
  { view: "day", label: "Day", icon: CalendarDays, key: "D" },
  { view: "week", label: "Week", icon: CalendarRange, key: "W" },
  { view: "inbox", label: "Inbox", icon: Inbox, key: "I" },
];

export function Sidebar({ today }: { today: string }) {
  const view = useUI((s) => s.view);
  const setView = useUI((s) => s.setView);
  const selected = useUI((s) => s.selectedDate);
  const setSettingsOpen = useUI((s) => s.setSettingsOpen);
  const tasks = useTaskStore((s) => s.tasks);
  const categories = useTaskStore((s) => s.categories);
  const workDays = useSettings((s) => s.workDays);

  const inboxCount = useMemo(
    () => tasks.filter((t) => !t.startTime && t.recurrence.type === "none" && t.status !== "completed" && t.date <= today).length,
    [tasks, today],
  );
  const dayCounts = useMemo(() => {
    const m = new Map<string, number>();
    occurrencesOn(tasks, selected, workDays).forEach((o) => m.set(o.task.categoryId, (m.get(o.task.categoryId) ?? 0) + 1));
    return m;
  }, [tasks, selected, workDays]);

  return (
    <aside className="glass hidden w-[260px] shrink-0 flex-col gap-5 rounded-[26px] p-4 lg:flex">
      <div className="flex items-center gap-2.5 px-1">
        <Logo />
        <span className="text-[18px] font-bold tracking-tight">Dayflow</span>
      </div>
      <nav className="flex flex-col gap-0.5" aria-label="Views">
        {NAV.map(({ view: v, label, icon: Icon, key }) => {
          const active = v === view;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition", active ? "text-white" : "hover:bg-black/5 dark:hover:bg-white/10")}
            >
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-xl bg-ios-blue shadow-[0_4px_14px_rgb(10_132_255/0.35)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <Icon size={17} strokeWidth={1.75} />
              {label}
              {v === "inbox" && inboxCount > 0 && (
                <span className={cn("ml-auto rounded-full px-1.5 text-[11px] font-semibold", active ? "bg-white/25" : "bg-black/5 text-muted dark:bg-white/10")}>{inboxCount}</span>
              )}
              {!(v === "inbox" && inboxCount > 0) && <kbd className={cn("ml-auto font-mono text-[10px]", active ? "text-white/70" : "text-muted/70")}>{key}</kbd>}
            </button>
          );
        })}
      </nav>
      <MiniCalendar today={today} />
      <div className="flex flex-col gap-1">
        <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Categories</p>
        {categories.map((c) => (
          <div key={c.id} className="flex items-center gap-2.5 rounded-lg px-2 py-1 text-[13px]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
            <span className="flex-1 truncate">{c.name}</span>
            <span className="text-[11px] tabular-nums text-muted">{dayCounts.get(c.id) ?? 0}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        className="mt-auto flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] font-medium text-muted transition hover:bg-black/5 hover:text-[var(--fg)] dark:hover:bg-white/10"
      >
        <Settings size={17} strokeWidth={1.75} /> Settings
      </button>
    </aside>
  );
}

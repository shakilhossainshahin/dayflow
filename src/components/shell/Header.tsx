"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronLeft, ChevronRight, Command, Monitor, Moon, Plus, Search, Sun } from "lucide-react";
import { formatDateLong, parseISODate, relativeDayLabel, addDays } from "@/lib/time";
import { useData } from "@/store/data";
import { useMembership } from "@/store/session";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { Logo } from "./Logo";
import { NAV } from "./nav";

export function Header({ today }: { today: string }) {
  const ui = useUI();
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const unread = useData((s) => s.notifications.filter((n) => !n.read_at).length);
  const org = useData((s) => s.org);
  const m = useMembership();
  const manager = m?.access === "admin" || m?.access === "manager";
  const date = ui.selectedDate;

  let title = NAV.find((n) => n.view === ui.view)?.label ?? "";
  let subtitle = org?.name ?? "";
  if (ui.view === "today") {
    title = relativeDayLabel(date, today) ?? parseISODate(date).toLocaleDateString(undefined, { weekday: "long" });
    subtitle = formatDateLong(date);
  }
  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const ThemeIcon = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] lg:flex-nowrap lg:pt-1">
      <div className="lg:hidden"><Logo size={34} /></div>
      <div className="min-w-0 flex-1 basis-40">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${ui.view}:${title}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-tight lg:text-[30px]">{title}</h1>
            <p className="truncate text-[13px] font-medium text-muted">{subtitle}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      {ui.view === "today" && (
        <div className="glass order-last flex w-full items-center justify-between rounded-full p-1 sm:order-none sm:w-auto sm:justify-start">
          <button type="button" aria-label="Previous day" onClick={() => ui.setSelectedDate(addDays(date, -1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => ui.setSelectedDate(today)} disabled={date === today} className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-ios-red disabled:text-muted">Today</button>
          <button type="button" aria-label="Next day" onClick={() => ui.setSelectedDate(addDays(date, 1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronRight size={18} /></button>
        </div>
      )}
      <button type="button" onClick={() => ui.setPaletteOpen(true)} aria-label="Search or run a command"
        className="glass hidden items-center gap-2 rounded-full py-2 pl-3 pr-2 text-[13px] text-muted transition hover:text-[var(--fg)] md:flex">
        <Search size={15} /> Search
        <kbd className="flex items-center gap-0.5 rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10"><Command size={10} />K</kbd>
      </button>
      <button type="button" aria-label={`${unread} unread notifications`} onClick={() => ui.setNotificationsOpen(true)} className="glass relative grid h-10 w-10 place-items-center rounded-full">
        <Bell size={17} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-ios-red px-1 text-[10.5px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <button type="button" aria-label={`Theme: ${theme}. Switch to ${next}`} onClick={() => setTheme(next)} className="glass hidden h-10 w-10 place-items-center rounded-full sm:grid"><ThemeIcon size={17} /></button>
      <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => ui.openForm({ personal: !manager })}
        className="hidden h-10 items-center gap-1.5 rounded-full bg-ios-blue px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgb(10_132_255/0.35)] md:flex">
        <Plus size={17} strokeWidth={2.5} /> {manager ? "New task" : "New"}
      </motion.button>
    </header>
  );
}

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Bell, ChevronLeft, ChevronRight, Command, Monitor, Moon, Plus, Search, Sun } from "lucide-react";
import { Avatar } from "@/components/shared/bits";
import { useNow } from "@/hooks/useNow";
import { formatDateLong, parseISODate, relativeDayLabel, addDays } from "@/lib/time";
import { useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { NAV } from "./nav";

function greeting(now: number) {
  if (!now) return "Hello";
  const h = new Date(now).getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function Header({ today }: { today: string }) {
  const ui = useUI();
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const unread = useData((s) => s.notifications.filter((n) => !n.read_at).length);
  const org = useData((s) => s.org);
  const profile = useSession((s) => s.profile);
  const m = useMembership();
  const now = useNow();
  const manager = m?.access === "admin" || m?.access === "manager";
  const date = ui.selectedDate;
  const first = profile?.full_name?.split(" ")[0] ?? "";

  let title = NAV.find((n) => n.view === ui.view)?.label ?? "";
  let subtitle = org?.name ?? "";
  if (ui.view === "today") {
    title = relativeDayLabel(date, today) ?? parseISODate(date).toLocaleDateString(undefined, { weekday: "long" });
    subtitle = formatDateLong(date);
  }
  const eyebrow = ui.view === "today" || ui.view === "dashboard" ? `${greeting(now)}${first ? `, ${first}` : ""}` : org?.name ?? "";
  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const ThemeIcon = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;
  const iconBtn = "glass relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition active:scale-95 lg:h-10 lg:w-10";

  return (
    <header className="flex items-center gap-2 pb-3 pt-[max(env(safe-area-inset-top),1rem)] lg:gap-3 lg:pt-1">
      <div className="min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${ui.view}:${title}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <p className="truncate text-[12px] font-semibold uppercase tracking-[0.08em] text-muted lg:hidden">{eyebrow}</p>
            <h1 className="truncate bg-gradient-to-br from-[var(--fg)] to-[color-mix(in_srgb,var(--fg)_62%,#5e5ce6)] bg-clip-text text-[30px] font-extrabold leading-[1.1] tracking-tight text-transparent lg:text-[30px] lg:font-bold">{title}</h1>
            <p className="hidden truncate text-[13px] font-medium text-muted lg:block">{subtitle}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      {ui.view === "today" && (
        <div className="glass hidden items-center rounded-full p-1 lg:flex">
          <button type="button" aria-label="Previous day" onClick={() => ui.setSelectedDate(addDays(date, -1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => ui.setSelectedDate(today)} disabled={date === today} className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-ios-red disabled:text-muted">Today</button>
          <button type="button" aria-label="Next day" onClick={() => ui.setSelectedDate(addDays(date, 1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronRight size={18} /></button>
        </div>
      )}
      <button type="button" onClick={() => ui.setPaletteOpen(true)} aria-label="Search or run a command" className={`${iconBtn} md:hidden`}><Search size={18} /></button>
      <button type="button" onClick={() => ui.setPaletteOpen(true)} aria-label="Search or run a command"
        className="glass hidden items-center gap-2 rounded-full py-2 pl-3 pr-2 text-[13px] text-muted transition hover:text-[var(--fg)] md:flex">
        <Search size={15} /> Search
        <kbd className="flex items-center gap-0.5 rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10"><Command size={10} />K</kbd>
      </button>
      <button type="button" aria-label={`${unread} unread notifications`} onClick={() => ui.setNotificationsOpen(true)} className={iconBtn}>
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ios-red px-1 text-[10.5px] font-bold text-white ring-2 ring-[var(--bg)]">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <button type="button" aria-label={`Theme: ${theme}. Switch to ${next}`} onClick={() => setTheme(next)} className={`${iconBtn} hidden md:grid`}><ThemeIcon size={17} /></button>
      <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => ui.openForm({ personal: !manager })}
        className="btn-grad hidden h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold md:flex">
        <Plus size={17} strokeWidth={2.5} /> {manager ? "New task" : "New"}
      </motion.button>
      {m && (
        <button type="button" aria-label="Profile and settings" onClick={() => ui.setSettingsOpen(true)} className="shrink-0 rounded-full p-0.5 ring-2 ring-white/70 shadow-md transition active:scale-95 dark:ring-white/20 lg:hidden">
          <Avatar id={m.user_id} name={profile?.full_name || "?"} size={38} />
        </button>
      )}
    </header>
  );
}

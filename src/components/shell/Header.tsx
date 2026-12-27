"use client";

import { ChevronLeft, ChevronRight, Command, Monitor, Moon, Plus, Search, Settings, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Segmented } from "@/components/ui/Segmented";
import { addDays, formatDateLong, formatDateShort, parseISODate, relativeDayLabel, weekDates } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { Logo } from "./Logo";

export function Header({ today }: { today: string }) {
  const ui = useUI();
  const weekStartsOn = useSettings((s) => s.weekStartsOn);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const date = ui.selectedDate;
  const step = ui.view === "week" ? 7 : 1;

  let title: string;
  let subtitle: string;
  if (ui.view === "week") {
    const w = weekDates(date, weekStartsOn);
    title = parseISODate(date).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    subtitle = `${formatDateShort(w[0])} – ${formatDateShort(w[6])}`;
  } else if (ui.view === "inbox") {
    title = "Inbox";
    subtitle = "Everything without a time";
  } else {
    const rel = relativeDayLabel(date, today);
    title = rel ?? parseISODate(date).toLocaleDateString(undefined, { weekday: "long" });
    subtitle = formatDateLong(date);
  }

  const nextTheme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  const ThemeIcon = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] lg:flex-nowrap lg:pt-1">
      <div className="lg:hidden"><Logo size={34} /></div>
      <div className="min-w-0 flex-1 basis-40">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${ui.view}:${title}:${subtitle}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <h1 className="truncate text-[26px] font-bold leading-tight tracking-tight lg:text-[30px]">{title}</h1>
            <p className="truncate text-[13px] font-medium text-muted">{subtitle}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {ui.view !== "inbox" && (
        <div className="glass order-last flex w-full items-center justify-between rounded-full p-1 sm:order-none sm:w-auto sm:justify-start">
          <button type="button" aria-label={`Previous ${step === 7 ? "week" : "day"}`} onClick={() => ui.setSelectedDate(addDays(date, -step))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronLeft size={18} /></button>
          <button
            type="button"
            onClick={() => ui.setSelectedDate(today)}
            disabled={date === today}
            className="rounded-full px-2.5 py-1 text-[13px] font-semibold text-ios-red disabled:text-muted"
          >
            Today
          </button>
          <button type="button" aria-label={`Next ${step === 7 ? "week" : "day"}`} onClick={() => ui.setSelectedDate(addDays(date, step))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"><ChevronRight size={18} /></button>
        </div>
      )}

      <div className="hidden md:block lg:hidden xl:block">
        <Segmented
          value={ui.view}
          onChange={ui.setView}
          options={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "inbox", label: "Inbox" }]}
        />
      </div>

      <button
        type="button"
        onClick={() => ui.setPaletteOpen(true)}
        className="glass hidden items-center gap-2 rounded-full py-2 pl-3 pr-2 text-[13px] text-muted transition hover:text-[var(--fg)] md:flex"
        aria-label="Search or run a command"
      >
        <Search size={15} /> Search
        <kbd className="flex items-center gap-0.5 rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10"><Command size={10} />K</kbd>
      </button>

      <button type="button" aria-label={`Theme: ${theme}. Switch to ${nextTheme}`} onClick={() => setTheme(nextTheme)} className="glass grid h-10 w-10 place-items-center rounded-full">
        <ThemeIcon size={17} />
      </button>
      <button type="button" aria-label="Settings" onClick={() => ui.setSettingsOpen(true)} className="glass grid h-10 w-10 place-items-center rounded-full lg:hidden">
        <Settings size={17} />
      </button>
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={() => ui.openEditor({ defaults: { date } })}
        className="hidden h-10 items-center gap-1.5 rounded-full bg-ios-blue px-4 text-[14px] font-semibold text-white shadow-[0_6px_18px_rgb(10_132_255/0.35)] md:flex"
      >
        <Plus size={17} strokeWidth={2.5} /> New
      </motion.button>
    </header>
  );
}

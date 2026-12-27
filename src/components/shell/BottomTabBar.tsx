"use client";

import { motion } from "framer-motion";
import { CalendarDays, CalendarRange, Inbox, Plus, Search } from "lucide-react";
import { useUI, type View } from "@/store/ui";
import { cn } from "@/lib/cn";

const TABS: { view: View; label: string; icon: typeof CalendarDays }[] = [
  { view: "day", label: "Day", icon: CalendarDays },
  { view: "week", label: "Week", icon: CalendarRange },
  { view: "inbox", label: "Inbox", icon: Inbox },
];

export function BottomTabBar() {
  const view = useUI((s) => s.view);
  const setView = useUI((s) => s.setView);
  const openEditor = useUI((s) => s.openEditor);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const date = useUI((s) => s.selectedDate);

  return (
    <>
      <motion.button
        type="button"
        aria-label="New task"
        whileTap={{ scale: 0.9 }}
        onClick={() => openEditor({ defaults: { date } })}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-ios-blue text-white shadow-[0_10px_30px_rgb(10_132_255/0.45)] md:hidden"
      >
        <Plus size={26} strokeWidth={2.5} />
      </motion.button>
      <nav
        aria-label="Views"
        className="glass-strong fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 flex items-center justify-around rounded-[26px] px-2 py-1.5 lg:hidden"
      >
        {TABS.map(({ view: v, label, icon: Icon }) => {
          const active = v === view;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-semibold transition", active ? "text-ios-blue" : "text-muted")}
            >
              {active && <motion.span layoutId="tab-pill" className="absolute inset-0 -z-10 rounded-2xl bg-ios-blue/10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <Icon size={22} strokeWidth={active ? 2 : 1.6} />
              {label}
            </button>
          );
        })}
        <button type="button" onClick={() => setPaletteOpen(true)} className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold text-muted">
          <Search size={22} strokeWidth={1.6} />
          Search
        </button>
      </nav>
    </>
  );
}

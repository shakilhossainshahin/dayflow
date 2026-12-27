"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { localDate } from "@/lib/datetime";
import { isMine } from "@/lib/taskLogic";
import { addDays, parseISODate, startOfWeek, toISODate } from "@/lib/time";
import { useData } from "@/store/data";
import { useSession } from "@/store/session";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

export function MiniCalendar({ today }: { today: string }) {
  const selected = useUI((s) => s.selectedDate);
  const setSelectedDate = useUI((s) => s.setSelectedDate);
  const setView = useUI((s) => s.setView);
  const weekStartsOn = useSettings((s) => s.weekStartsOn);
  const tasks = useData((s) => s.tasks);
  const uid = useSession((s) => s.user?.id ?? "");
  const [offset, setOffset] = useState(0);
  const base = parseISODate(selected || today);
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const gridStart = startOfWeek(toISODate(month), weekStartsOn);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const busy = useMemo(() => {
    const s = new Set<string>();
    for (const t of tasks) {
      if (!isMine(t, uid)) continue;
      if (t.planned_start) s.add(localDate(t.planned_start));
      if (t.due_at) s.add(localDate(t.due_at));
    }
    return s;
  }, [tasks, uid]);
  const headers = Array.from({ length: 7 }, (_, i) => ["S", "M", "T", "W", "T", "F", "S"][(weekStartsOn + i) % 7]);
  return (
    <div className="px-1">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[13px] font-semibold">{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <div className="flex">
          <button type="button" aria-label="Previous month" onClick={() => setOffset(offset - 1)} className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-black/5 dark:hover:bg-white/10"><ChevronLeft size={14} /></button>
          <button type="button" aria-label="Next month" onClick={() => setOffset(offset + 1)} className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-black/5 dark:hover:bg-white/10"><ChevronRight size={14} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center">
        {headers.map((h, i) => <span key={i} className="py-1 text-[10px] font-semibold text-muted">{h}</span>)}
        {days.map((d) => {
          const inMonth = parseISODate(d).getMonth() === month.getMonth();
          const isSel = d === selected, isToday = d === today;
          return (
            <button key={d} type="button" onClick={() => { setSelectedDate(d); setView("today"); setOffset(0); }} aria-label={d} aria-current={isToday ? "date" : undefined}
              className={cn("relative mx-auto grid h-7 w-7 place-items-center rounded-full text-[12px] tabular-nums transition", !inMonth && "opacity-35",
                isSel ? (isToday ? "bg-ios-red text-white" : "bg-[var(--fg)] text-[var(--bg)]") : isToday ? "font-bold text-ios-red" : "hover:bg-black/5 dark:hover:bg-white/10")}>
              {parseISODate(d).getDate()}
              {busy.has(d) && !isSel && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-ios-blue/70" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

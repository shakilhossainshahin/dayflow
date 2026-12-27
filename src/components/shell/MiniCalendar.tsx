"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { occursOn } from "@/lib/recurrence";
import { addDays, parseISODate, startOfWeek, toISODate } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

export function MiniCalendar({ today }: { today: string }) {
  const selected = useUI((s) => s.selectedDate);
  const setSelectedDate = useUI((s) => s.setSelectedDate);
  const weekStartsOn = useSettings((s) => s.weekStartsOn);
  const workDays = useSettings((s) => s.workDays);
  const tasks = useTaskStore((s) => s.tasks);
  const [offset, setOffset] = useState(0);

  const base = parseISODate(selected || today);
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const monthISO = toISODate(month);
  const gridStart = startOfWeek(monthISO, weekStartsOn);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const busy = new Set(days.filter((d) => tasks.some((t) => occursOn(t, d, workDays))));
  const headers = Array.from({ length: 7 }, (_, i) => ["S", "M", "T", "W", "T", "F", "S"][(weekStartsOn + i) % 7]);

  return (
    <div className="px-1">
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[13px] font-semibold">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </span>
        <div className="flex">
          <button type="button" aria-label="Previous month" onClick={() => setOffset(offset - 1)} className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-black/5 dark:hover:bg-white/10"><ChevronLeft size={14} /></button>
          <button type="button" aria-label="Next month" onClick={() => setOffset(offset + 1)} className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-black/5 dark:hover:bg-white/10"><ChevronRight size={14} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center">
        {headers.map((h, i) => <span key={i} className="py-1 text-[10px] font-semibold text-muted">{h}</span>)}
        {days.map((d) => {
          const inMonth = parseISODate(d).getMonth() === month.getMonth();
          const isSel = d === selected;
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => { setSelectedDate(d); setOffset(0); }}
              aria-label={d}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "relative mx-auto grid h-7 w-7 place-items-center rounded-full text-[12px] tabular-nums transition",
                !inMonth && "opacity-35",
                isSel ? (isToday ? "bg-ios-red text-white" : "bg-[var(--fg)] text-[var(--bg)]") : isToday ? "font-bold text-ios-red" : "hover:bg-black/5 dark:hover:bg-white/10",
              )}
            >
              {parseISODate(d).getDate()}
              {busy.has(d) && !isSel && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-ios-blue/70" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

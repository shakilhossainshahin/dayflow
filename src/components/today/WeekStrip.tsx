"use client";

import { useEffect, useMemo, useRef } from "react";
import { addDays, parseISODate } from "@/lib/time";
import { cn } from "@/lib/cn";

/** Swipeable day picker for phones: three weeks back, five ahead. */
export function WeekStrip({ date, today, busy, onPick }: { date: string; today: string; busy: Set<string>; onPick: (d: string) => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const days = useMemo(() => Array.from({ length: 56 }, (_, i) => addDays(today || date, i - 21)), [today, date]);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-day="${date}"]`);
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [date]);
  return (
    <div className="flex items-center gap-2">
      <div ref={ref} className="no-scrollbar -mx-4 flex flex-1 snap-x gap-1.5 overflow-x-auto px-4 py-1">
        {days.map((d) => {
          const on = d === date;
          const isToday = d === today;
          const dt = parseISODate(d);
          return (
            <button key={d} data-day={d} type="button" onClick={() => onPick(d)} aria-pressed={on} aria-label={dt.toDateString()}
              className={cn("relative flex w-[46px] shrink-0 snap-center flex-col items-center gap-0.5 rounded-[16px] py-2 transition active:scale-95",
                on ? "btn-grad" : "glass")}>
              <span className={cn("text-[10.5px] font-semibold uppercase", on ? "text-white/85" : "text-muted")}>{dt.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 3)}</span>
              <span className={cn("text-[17px] font-bold tabular", !on && isToday && "text-ios-red")}>{dt.getDate()}</span>
              <span className={cn("h-1 w-1 rounded-full", busy.has(d) ? (on ? "bg-white" : "bg-ios-blue") : "bg-transparent")} />
            </button>
          );
        })}
      </div>
      {date !== today && (
        <button type="button" onClick={() => onPick(today)} className="glass shrink-0 rounded-full px-3 py-2 text-[12.5px] font-bold text-ios-red">Today</button>
      )}
    </div>
  );
}

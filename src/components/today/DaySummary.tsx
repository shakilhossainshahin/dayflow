"use client";

import { ArrowRight, TriangleAlert } from "lucide-react";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { formatDuration, formatTime, toMinutes } from "@/lib/time";
import type { PlanItem } from "./types";

export function DaySummary({ items, planned, overdue, isToday, nowMinutes, hour12, onOpen }: {
  items: PlanItem[]; planned: PlanItem[]; overdue: number; isToday: boolean; nowMinutes: number; hour12: boolean; onOpen: (i: PlanItem) => void;
}) {
  const total = items.length;
  const done = items.filter((i) => i.done || i.status === "submitted").length;
  const mins = planned.reduce((s, i) => s + (toMinutes(i.endTime!) - toMinutes(i.startTime!)), 0);
  const upNext = isToday ? planned.find((i) => !i.done && toMinutes(i.endTime!) > nowMinutes) : undefined;
  return (
    <section aria-label="Day summary" className="glass rounded-[22px] p-4">
      <div className="flex items-center gap-4">
        <ProgressRing value={total ? done / total : 0} size={68}>
          <span className="text-[15px] font-bold tabular-nums">{total ? Math.round((done / total) * 100) : 0}%</span>
        </ProgressRing>
        <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
          <Stat label="Done" value={`${done}/${total}`} />
          <Stat label="Planned" value={formatDuration(mins)} />
          <Stat label="Blocks" value={String(planned.length)} />
          <Stat label="Overdue" value={overdue ? <span className="inline-flex items-center gap-1 text-ios-red"><TriangleAlert size={12} />{overdue}</span> : "0"} />
        </div>
      </div>
      {upNext && (
        <button type="button" onClick={() => onOpen(upNext)} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-black/[0.04] px-3 py-2.5 text-left transition hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/10">
          <span className="h-8 w-1 rounded-full" style={{ background: upNext.color }} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">{toMinutes(upNext.startTime!) <= nowMinutes ? "Now" : "Up next"}</span>
            <span className="block truncate text-[14px] font-semibold">{upNext.title}</span>
          </span>
          <span className="text-[12px] font-medium text-muted">{formatTime(upNext.startTime!, hour12)}</span>
          <ArrowRight size={14} className="text-muted" />
        </button>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="text-[15px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}

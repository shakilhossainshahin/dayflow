"use client";

import { ArrowRight, TriangleAlert } from "lucide-react";
import type { Occurrence } from "@/types/task";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { durationMinutes, formatDuration, formatTime, toMinutes } from "@/lib/time";
import { findConflicts } from "@/lib/conflicts";
import { useUI } from "@/store/ui";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";

interface Props { occurrences: Occurrence[]; isToday: boolean; nowMinutes: number; hour12: boolean }

export function DaySummary({ occurrences, isToday, nowMinutes, hour12 }: Props) {
  const openEditor = useUI((s) => s.openEditor);
  const cats = useCategoryMap();
  const total = occurrences.length;
  const done = occurrences.filter((o) => o.status === "completed").length;
  const scheduled = occurrences.filter((o) => o.task.startTime);
  const planned = scheduled.reduce((sum, o) => sum + durationMinutes(o.task.startTime, o.task.endTime), 0);
  const conflicts = findConflicts(scheduled).size;
  const upNext = isToday
    ? scheduled.find((o) => o.status !== "completed" && toMinutes(o.task.endTime!) > nowMinutes)
    : undefined;

  return (
    <section aria-label="Day summary" className="glass rounded-[22px] p-4">
      <div className="flex items-center gap-4">
        <ProgressRing value={total ? done / total : 0} size={68}>
          <span className="text-[15px] font-bold tabular-nums">{total ? Math.round((done / total) * 100) : 0}%</span>
        </ProgressRing>
        <div className="grid flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
          <Stat label="Done" value={`${done}/${total}`} />
          <Stat label="Planned" value={formatDuration(planned)} />
          <Stat label="Blocks" value={String(scheduled.length)} />
          <Stat
            label="Overlaps"
            value={
              conflicts ? (
                <span className="inline-flex items-center gap-1 text-ios-red"><TriangleAlert size={12} />{conflicts}</span>
              ) : "0"
            }
          />
        </div>
      </div>
      {upNext && (
        <button
          type="button"
          onClick={() => openEditor({ taskId: upNext.task.id, occurrenceDate: upNext.date })}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-black/[0.04] px-3 py-2.5 text-left transition hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/10"
        >
          <span className="h-8 w-1 rounded-full" style={{ background: (cats.get(upNext.task.categoryId) ?? FALLBACK_CATEGORY).color }} />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">
              {toMinutes(upNext.task.startTime!) <= nowMinutes ? "Now" : "Up next"}
            </span>
            <span className="block truncate text-[14px] font-semibold">{upNext.task.title}</span>
          </span>
          <span className="text-[12px] font-medium text-muted">{formatTime(upNext.task.startTime!, hour12)}</span>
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

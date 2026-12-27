"use client";

import { useDroppable } from "@dnd-kit/core";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import type { Occurrence } from "@/types/task";
import { findConflicts, layoutLanes } from "@/lib/conflicts";
import { formatHourLabel, formatTime, fromMinutes, snap } from "@/lib/time";
import { useUI } from "@/store/ui";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";
import { GUTTER, HOUR_HEIGHT, TIMELINE_ID, minutesToPx, pxToMinutes, recentlyDragged } from "./dnd";
import { TimelineBlock } from "./TimelineBlock";

export interface DropPreview { start: number; duration: number; color: string }

interface Props {
  date: string;
  occurrences: Occurrence[];
  isToday: boolean;
  nowMinutes: number;
  hour12: boolean;
  preview: DropPreview | null;
  timelineRef: RefObject<HTMLDivElement | null>;
}

const HOURS = Array.from({ length: 25 }, (_, i) => i);

export function Timeline({ date, occurrences, isToday, nowMinutes, hour12, preview, timelineRef }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_ID });
  const openEditor = useUI((s) => s.openEditor);
  const cats = useCategoryMap();

  const scheduled = useMemo(() => occurrences.filter((o) => o.task.startTime && o.task.endTime), [occurrences]);
  const lanes = useMemo(() => layoutLanes(scheduled), [scheduled]);
  const conflicts = useMemo(() => findConflicts(scheduled), [scheduled]);

  // Scroll to "now" (today) or the first block (other days) when the day changes.
  const firstStart = scheduled[0]?.task.startTime;
  const didInitialScroll = useRef(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = isToday
      ? nowMinutes - 90
      : firstStart
        ? Number(firstStart.slice(0, 2)) * 60 - 30
        : 7 * 60;
    el.scrollTo({ top: Math.max(0, minutesToPx(target)), behavior: didInitialScroll.current ? "smooth" : "instant" });
    didInitialScroll.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the day changes
  }, [date, isToday]);

  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    timelineRef.current = node;
  };

  const onBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (recentlyDragged() || e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const start = Math.min(23 * 60, snap(pxToMinutes(e.clientY - rect.top), 30));
    openEditor({ defaults: { date, startTime: fromMinutes(start), endTime: fromMinutes(start + 60) } });
  };

  return (
    <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain px-2 pb-28 lg:pb-8">
      <div
        ref={setRefs}
        onClick={onBackgroundClick}
        className="relative cursor-cell"
        style={{ height: HOUR_HEIGHT * 24 + 16, marginTop: 8 }}
        aria-label="Day timeline. Click an empty slot to add a task."
      >
        {HOURS.map((h) => (
          <div key={h} className="pointer-events-none absolute inset-x-0" style={{ top: h * HOUR_HEIGHT }}>
            <span
              className="absolute -translate-y-1/2 pr-2 text-right text-[11px] font-medium tabular-nums text-muted"
              style={{ width: GUTTER }}
            >
              {h < 24 ? formatHourLabel(h, hour12) : ""}
            </span>
            <div className="absolute right-0 border-t hairline" style={{ left: GUTTER }} />
            <div
              className="absolute right-0 border-t border-dashed hairline opacity-50"
              style={{ left: GUTTER, top: HOUR_HEIGHT / 2 }}
            />
          </div>
        ))}

        {isOver && (
          <div className="pointer-events-none absolute inset-y-0 right-0 rounded-xl bg-ios-blue/[0.04]" style={{ left: GUTTER }} />
        )}

        {preview && (
          <div
            className="pointer-events-none absolute z-20 rounded-[12px] border-2 border-dashed"
            style={{
              top: minutesToPx(preview.start),
              height: Math.max(minutesToPx(preview.duration), 20),
              left: GUTTER + 4,
              right: 4,
              borderColor: preview.color,
              background: `color-mix(in srgb, ${preview.color} 10%, transparent)`,
            }}
          >
            <span className="absolute -top-2.5 left-2 rounded-full px-1.5 text-[11px] font-semibold text-white" style={{ background: preview.color }}>
              {formatTime(fromMinutes(preview.start), hour12)}
            </span>
          </div>
        )}

        {scheduled.map((o) => {
          const l = lanes.get(o.key) ?? { lane: 0, lanes: 1 };
          return (
            <TimelineBlock
              key={o.key}
              occ={o}
              category={cats.get(o.task.categoryId) ?? FALLBACK_CATEGORY}
              lane={l.lane}
              lanes={l.lanes}
              conflict={conflicts.has(o.key)}
              hour12={hour12}
            />
          );
        })}

        {isToday && (
          <div
            className="pointer-events-none absolute right-0 z-30 flex items-center"
            style={{ top: minutesToPx(nowMinutes), left: GUTTER - 6 }}
            aria-label={`Now, ${formatTime(fromMinutes(nowMinutes), hour12)}`}
          >
            <span className="h-2.5 w-2.5 -translate-y-px rounded-full bg-ios-red shadow-[0_0_0_3px_var(--bg)]" />
            <span className="h-[2px] flex-1 bg-ios-red" />
          </div>
        )}
      </div>
    </div>
  );
}

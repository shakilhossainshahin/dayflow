"use client";

import { useDroppable } from "@dnd-kit/core";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { findConflicts, layoutLanes } from "@/lib/conflicts";
import { formatHourLabel, formatTime, fromMinutes, snap } from "@/lib/time";
import { GUTTER, HOUR_HEIGHT, TIMELINE_ID, minutesToPx, pxToMinutes, recentlyDragged } from "./dnd";
import { TimelineBlock } from "./TimelineBlock";
import type { PlanItem } from "./types";

export interface DropPreview { start: number; duration: number; color: string }
export interface DeadlineMark { key: string; minutes: number; title: string }

interface Props {
  date: string;
  items: PlanItem[];
  deadlines: DeadlineMark[];
  isToday: boolean;
  nowMinutes: number;
  hour12: boolean;
  preview: DropPreview | null;
  timelineRef: RefObject<HTMLDivElement | null>;
  onCreateAt: (minutes: number) => void;
  onToggle: (item: PlanItem) => void;
  onResize: (item: PlanItem, endMinutes: number) => void;
  onOpen: (item: PlanItem) => void;
}

const HOURS = Array.from({ length: 25 }, (_, i) => i);

export function Timeline(p: Props) {
  const { date, items, deadlines, isToday, nowMinutes, hour12, preview, timelineRef } = p;
  const scrollRef = useRef<HTMLDivElement>(null);
  const { setNodeRef, isOver } = useDroppable({ id: TIMELINE_ID });
  const lanes = useMemo(() => layoutLanes(items), [items]);
  const conflicts = useMemo(() => findConflicts(items), [items]);

  const firstStart = items[0]?.startTime;
  const didScroll = useRef(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = isToday ? nowMinutes - 90 : firstStart ? Number(firstStart.slice(0, 2)) * 60 - 30 : 8 * 60;
    el.scrollTo({ top: Math.max(0, minutesToPx(target)), behavior: didScroll.current ? "smooth" : "instant" });
    didScroll.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the day changes
  }, [date, isToday]);

  const setRefs = (node: HTMLDivElement | null) => {
    setNodeRef(node);
    timelineRef.current = node;
  };

  return (
    <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain px-2 pb-28 lg:pb-8">
      <div
        ref={setRefs}
        onClick={(e) => {
          if (recentlyDragged() || e.target !== e.currentTarget) return;
          const rect = e.currentTarget.getBoundingClientRect();
          p.onCreateAt(Math.min(23 * 60, snap(pxToMinutes(e.clientY - rect.top), 30)));
        }}
        className="relative cursor-cell"
        style={{ height: HOUR_HEIGHT * 24 + 16, marginTop: 8 }}
        aria-label="Day timeline. Click an empty slot to add a personal block."
      >
        {HOURS.map((h) => (
          <div key={h} className="pointer-events-none absolute inset-x-0" style={{ top: h * HOUR_HEIGHT }}>
            <span className="absolute -translate-y-1/2 pr-2 text-right text-[11px] font-medium tabular-nums text-muted" style={{ width: GUTTER }}>
              {h < 24 ? formatHourLabel(h, hour12) : ""}
            </span>
            <div className="absolute right-0 border-t hairline" style={{ left: GUTTER }} />
            <div className="absolute right-0 border-t border-dashed hairline opacity-50" style={{ left: GUTTER, top: HOUR_HEIGHT / 2 }} />
          </div>
        ))}
        {isOver && <div className="pointer-events-none absolute inset-y-0 right-0 rounded-xl bg-ios-blue/[0.04]" style={{ left: GUTTER }} />}

        {deadlines.map((d) => (
          <div key={d.key} className="pointer-events-none absolute right-1 z-[5] flex items-center gap-1" style={{ top: minutesToPx(d.minutes), left: GUTTER }}>
            <span className="h-0 flex-1 border-t-[1.5px] border-dashed border-ios-orange/70" />
            <span className="max-w-[45%] truncate rounded-full bg-ios-orange/15 px-1.5 text-[10.5px] font-semibold text-ios-orange">
              ⚑ {formatTime(fromMinutes(d.minutes), hour12)} {d.title}
            </span>
          </div>
        ))}

        {preview && (
          <div
            className="pointer-events-none absolute z-20 rounded-[12px] border-2 border-dashed"
            style={{
              top: minutesToPx(preview.start), height: Math.max(minutesToPx(preview.duration), 20), left: GUTTER + 4, right: 4,
              borderColor: preview.color, background: `color-mix(in srgb, ${preview.color} 10%, transparent)`,
            }}
          >
            <span className="absolute -top-2.5 left-2 rounded-full px-1.5 text-[11px] font-semibold text-white" style={{ background: preview.color }}>
              {formatTime(fromMinutes(preview.start), hour12)}
            </span>
          </div>
        )}

        {items.map((it) => {
          const l = lanes.get(it.key) ?? { lane: 0, lanes: 1 };
          return (
            <TimelineBlock key={it.key} item={it} lane={l.lane} lanes={l.lanes} conflict={conflicts.has(it.key)} hour12={hour12}
              onToggle={p.onToggle} onResize={p.onResize} onOpen={p.onOpen} />
          );
        })}

        {isToday && (
          <div className="pointer-events-none absolute right-0 z-30 flex items-center" style={{ top: minutesToPx(nowMinutes), left: GUTTER - 6 }}>
            <span className="h-2.5 w-2.5 -translate-y-px rounded-full bg-ios-red shadow-[0_0_0_3px_var(--bg)]" />
            <span className="h-[2px] flex-1 bg-ios-red" />
          </div>
        )}
      </div>
    </div>
  );
}

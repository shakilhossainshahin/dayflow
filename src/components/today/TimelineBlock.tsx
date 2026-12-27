"use client";

import { useDraggable } from "@dnd-kit/core";
import { motion } from "framer-motion";
import { Repeat, TriangleAlert, User } from "lucide-react";
import { useRef, useState } from "react";
import { Checkbox } from "@/components/ui/Checkbox";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { formatDuration, formatTime, fromMinutes, snap, toMinutes } from "@/lib/time";
import { cn } from "@/lib/cn";
import { GUTTER, minutesToPx, pxToMinutes, recentlyDragged, type DragData } from "./dnd";
import type { PlanItem } from "./types";

interface Props {
  item: PlanItem;
  lane: number;
  lanes: number;
  conflict: boolean;
  hour12: boolean;
  onToggle: (item: PlanItem) => void;
  onResize: (item: PlanItem, endMinutes: number) => void;
  onOpen: (item: PlanItem) => void;
}

export function TimelineBlock({ item, lane, lanes, conflict, hour12, onToggle, onResize, onOpen }: Props) {
  const data: DragData = { kind: "block", taskId: item.id };
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `block:${item.key}`, data });
  const start = toMinutes(item.startTime!);
  const [resizeEnd, setResizeEnd] = useState<number | null>(null);
  const end = resizeEnd ?? toMinutes(item.endTime!);
  const dur = end - start;
  const height = Math.max(minutesToPx(dur), 22);
  const compact = dur < 45;
  const origin = useRef<{ y: number; end: number } | null>(null);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    origin.current = { y: e.clientY, end: toMinutes(item.endTime!) };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const o = origin.current;
    if (!o) return;
    setResizeEnd(Math.max(start + 15, Math.min(24 * 60, snap(o.end + pxToMinutes(e.clientY - o.y)))));
  };
  const onUp = () => {
    if (origin.current && resizeEnd !== null && resizeEnd !== toMinutes(item.endTime!)) onResize(item, resizeEnd);
    origin.current = null;
    setResizeEnd(null);
  };

  const width = `calc((100% - ${GUTTER + 8}px) / ${lanes} - 3px)`;
  const left = `calc(${GUTTER + 4}px + (100% - ${GUTTER + 8}px) * ${lane} / ${lanes})`;

  return (
    <motion.div
      ref={setNodeRef}
      layout={!isDragging && resizeEnd === null}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: isDragging ? 0.35 : 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="absolute z-10 select-none"
      style={{ top: minutesToPx(start), height, left, width }}
    >
      <div
        {...listeners}
        {...attributes}
        role="button"
        aria-label={`${item.title}, ${formatTime(item.startTime!, hour12)} to ${formatTime(fromMinutes(end), hour12)}`}
        onClick={() => !recentlyDragged() && onOpen(item)}
        onKeyDown={(e) => e.key === "Enter" && onOpen(item)}
        className={cn(
          "group relative flex h-full cursor-grab touch-none overflow-hidden rounded-[12px] border-l-[3.5px] pl-2 pr-1.5 backdrop-blur-xl transition-shadow hover:shadow-[0_6px_20px_rgb(0_0_0/0.10)] active:cursor-grabbing",
          compact ? "items-center gap-2 py-0.5" : "flex-col gap-0.5 py-1.5",
          (conflict || item.overdue) && "ring-1 ring-ios-red/60",
        )}
        style={{ borderLeftColor: item.color, background: `color-mix(in srgb, ${item.color} ${item.done ? 9 : 17}%, var(--glass-strong))` }}
      >
        <div className={cn("flex min-w-0 items-center gap-2", !compact && "w-full")}>
          <Checkbox
            checked={item.done || item.status === "submitted"}
            onChange={() => onToggle(item)}
            color={item.status === "submitted" ? "#FF9F0A" : item.color}
            size={compact ? 16 : 18}
            label={item.personal ? `Mark ${item.title} done` : `Submit ${item.title}`}
          />
          <span className={cn("min-w-0 truncate font-semibold tracking-tight", compact ? "text-[12.5px]" : "text-[13.5px]", item.done && "text-muted line-through decoration-[1.5px]")}>
            {item.title}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1 text-muted">
            {(conflict || item.overdue) && <TriangleAlert size={12} className="text-ios-red" aria-label={item.overdue ? "Overdue" : "Overlaps another block"} />}
            <PriorityFlag priority={item.priority} size={11} />
            {item.recurring && <Repeat size={11} aria-label="Repeats" />}
            {item.personal && <User size={11} aria-label="Personal" />}
          </span>
        </div>
        {!compact && (
          <span className="truncate pl-[26px] text-[11.5px] font-medium" style={{ color: item.color }}>
            {formatTime(item.startTime!, hour12)} – {formatTime(fromMinutes(end), hour12)} · {formatDuration(dur)} · {item.label}
          </span>
        )}
        {!compact && dur >= 75 && item.notes && <span className="line-clamp-2 pl-[26px] text-[11.5px] text-muted">{item.notes}</span>}
      </div>
      <div
        role="separator"
        aria-label="Drag to change end time"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className="absolute inset-x-2 -bottom-1 z-20 flex h-3 cursor-ns-resize touch-none items-center justify-center opacity-0 transition-opacity hover:opacity-100 [@media(hover:none)]:opacity-60"
      >
        <span className="h-1 w-8 rounded-full" style={{ background: item.color }} />
      </div>
      {resizeEnd !== null && (
        <span className="glass-strong absolute -bottom-7 right-0 z-30 rounded-full px-2 py-0.5 text-[11px] font-semibold">
          {formatTime(fromMinutes(resizeEnd), hour12)} · {formatDuration(dur)}
        </span>
      )}
    </motion.div>
  );
}

"use client";

import { useDraggable } from "@dnd-kit/core";
import { motion } from "framer-motion";
import { Bell, Repeat, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import type { Category, Occurrence } from "@/types/task";
import { Checkbox } from "@/components/ui/Checkbox";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { formatDuration, formatTime, fromMinutes, snap, toMinutes } from "@/lib/time";
import { isRecurring } from "@/lib/recurrence";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { GUTTER, minutesToPx, pxToMinutes, recentlyDragged, type DragData } from "./dnd";

interface Props {
  occ: Occurrence;
  category: Category;
  lane: number;
  lanes: number;
  conflict: boolean;
  hour12: boolean;
}

export function TimelineBlock({ occ, category, lane, lanes, conflict, hour12 }: Props) {
  const { task } = occ;
  const data: DragData = { kind: "block", taskId: task.id, date: occ.date };
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `block:${occ.key}`, data });
  const toggleComplete = useTaskStore((s) => s.toggleComplete);
  const resizeTask = useTaskStore((s) => s.resizeTask);
  const openEditor = useUI((s) => s.openEditor);

  const start = toMinutes(task.startTime!);
  const [resizeEnd, setResizeEnd] = useState<number | null>(null);
  const end = resizeEnd ?? toMinutes(task.endTime!);
  const dur = end - start;
  const height = Math.max(minutesToPx(dur), 22);
  const compact = dur < 45;
  const done = occ.status === "completed";
  const resizeOrigin = useRef<{ y: number; end: number } | null>(null);

  const onResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeOrigin.current = { y: e.clientY, end: toMinutes(task.endTime!) };
  };
  const onResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const o = resizeOrigin.current;
    if (!o) return;
    const next = snap(o.end + pxToMinutes(e.clientY - o.y));
    setResizeEnd(Math.max(start + 15, Math.min(24 * 60, next)));
  };
  const onResizeUp = () => {
    if (resizeOrigin.current && resizeEnd !== null) resizeTask(task.id, fromMinutes(resizeEnd));
    resizeOrigin.current = null;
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
        aria-label={`${task.title}, ${formatTime(task.startTime!, hour12)} to ${formatTime(fromMinutes(end), hour12)}`}
        onClick={() => {
          if (recentlyDragged()) return;
          openEditor({ taskId: task.id, occurrenceDate: occ.date });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") openEditor({ taskId: task.id, occurrenceDate: occ.date });
        }}
        className={cn(
          "group relative flex h-full cursor-grab touch-none overflow-hidden rounded-[12px] border-l-[3.5px] pl-2 pr-1.5 backdrop-blur-xl transition-[box-shadow,transform] active:cursor-grabbing",
          "hover:shadow-[0_6px_20px_rgb(0_0_0/0.10)]",
          compact ? "items-center gap-2 py-0.5" : "flex-col gap-0.5 py-1.5",
          conflict && "ring-1 ring-ios-red/60",
        )}
        style={{
          borderLeftColor: category.color,
          background: `color-mix(in srgb, ${category.color} ${done ? 9 : 17}%, var(--glass-strong))`,
        }}
      >
        <div className={cn("flex min-w-0 items-center gap-2", !compact && "w-full")}>
          <Checkbox
            checked={done}
            onChange={() => toggleComplete(task.id, occ.date)}
            color={category.color}
            size={compact ? 16 : 18}
            label={`Mark ${task.title} ${done ? "not done" : "done"}`}
          />
          <span
            className={cn(
              "min-w-0 truncate font-semibold tracking-tight",
              compact ? "text-[12.5px]" : "text-[13.5px]",
              done && "text-muted line-through decoration-[1.5px]",
            )}
          >
            {task.title}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1 text-muted">
            {conflict && <TriangleAlert size={12} className="text-ios-red" aria-label="Overlaps another task" />}
            <PriorityFlag priority={task.priority} size={11} />
            {isRecurring(task) && <Repeat size={11} aria-label="Repeats" />}
            {task.reminderMinutesBefore > 0 && <Bell size={11} aria-label="Reminder set" />}
          </span>
        </div>
        {!compact && (
          <span className="truncate pl-[26px] text-[11.5px] font-medium" style={{ color: category.color }}>
            {formatTime(task.startTime!, hour12)} – {formatTime(fromMinutes(end), hour12)} · {formatDuration(dur)}
          </span>
        )}
        {!compact && dur >= 75 && task.notes && (
          <span className="line-clamp-2 pl-[26px] text-[11.5px] text-muted">{task.notes}</span>
        )}
      </div>
      {/* resize handle */}
      <div
        role="separator"
        aria-label="Drag to change end time"
        onPointerDown={onResizeDown}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeUp}
        onPointerCancel={onResizeUp}
        className="absolute inset-x-2 -bottom-1 z-20 flex h-3 cursor-ns-resize touch-none items-center justify-center opacity-0 transition-opacity hover:opacity-100 group-hover:opacity-60 [@media(hover:none)]:opacity-60"
      >
        <span className="h-1 w-8 rounded-full" style={{ background: category.color }} />
      </div>
      {resizeEnd !== null && (
        <span className="glass-strong absolute -bottom-7 right-0 z-30 rounded-full px-2 py-0.5 text-[11px] font-semibold">
          {formatTime(fromMinutes(resizeEnd), hour12)} · {formatDuration(dur)}
        </span>
      )}
    </motion.div>
  );
}

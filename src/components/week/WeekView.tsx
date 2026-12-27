"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { motion } from "framer-motion";
import { Plus, Repeat } from "lucide-react";
import { useMemo, useState } from "react";
import type { Category, Occurrence } from "@/types/task";
import { occurrencesOn, sortOccurrences, isRecurring } from "@/lib/recurrence";
import { formatTime, parseISODate, todayISO, weekDates, weekdayShort } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";
import { Checkbox } from "@/components/ui/Checkbox";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";
import { cn } from "@/lib/cn";
import { markDragEnd, recentlyDragged } from "@/components/day/dnd";

export function WeekView({ date }: { date: string }) {
  const tasks = useTaskStore((s) => s.tasks);
  const updateTask = useTaskStore((s) => s.updateTask);
  const weekStartsOn = useSettings((s) => s.weekStartsOn);
  const workDays = useSettings((s) => s.workDays);
  const hour12 = useSettings((s) => s.hour12);
  const cats = useCategoryMap();
  const now = useNow();
  const today = now ? todayISO(new Date(now)) : "";
  const days = useMemo(() => weekDates(date, weekStartsOn), [date, weekStartsOn]);
  const byDay = useMemo(
    () => days.map((d) => ({ date: d, items: sortOccurrences(occurrencesOn(tasks, d, workDays)) })),
    [days, tasks, workDays],
  );
  const [active, setActive] = useState<Occurrence | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    markDragEnd();
    setActive(null);
    const occ = e.active.data.current?.occ as Occurrence | undefined;
    const target = e.over?.id ? String(e.over.id).replace("day:", "") : null;
    if (!occ || !target || target === occ.date) return;
    updateTask(occ.task.id, { date: target });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setActive((e.active.data.current?.occ as Occurrence) ?? null)}
      onDragEnd={onDragEnd}
      onDragCancel={() => { setActive(null); markDragEnd(); }}
    >
      <div className="no-scrollbar flex h-full snap-x snap-mandatory gap-3 overflow-x-auto pb-24 lg:grid lg:grid-cols-7 lg:overflow-visible lg:pb-0">
        {byDay.map(({ date: d, items }, i) => (
          <DayColumn key={d} date={d} items={items} isToday={d === today} cats={cats} hour12={hour12} index={i} />
        ))}
      </div>
      <DragOverlay>
        {active && (
          <div className="w-48">
            <WeekCard occ={active} category={cats.get(active.task.categoryId) ?? FALLBACK_CATEGORY} hour12={hour12} dragging />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function DayColumn({
  date, items, isToday, cats, hour12, index,
}: { date: string; items: Occurrence[]; isToday: boolean; cats: Map<string, Category>; hour12: boolean; index: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}` });
  const setSelectedDate = useUI((s) => s.setSelectedDate);
  const setView = useUI((s) => s.setView);
  const openEditor = useUI((s) => s.openEditor);
  const done = items.filter((o) => o.status === "completed").length;

  return (
    <motion.section
      ref={setNodeRef}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, type: "spring", stiffness: 380, damping: 32 }}
      className={cn(
        "glass flex min-h-0 w-[78vw] max-w-[300px] shrink-0 snap-center flex-col rounded-[22px] p-2.5 transition sm:w-[46vw] lg:w-auto lg:max-w-none",
        isOver && "ring-2 ring-ios-blue/50",
      )}
      aria-label={`${weekdayShort(date)} ${date}`}
    >
      <header className="flex items-center justify-between px-1 pb-2">
        <button
          type="button"
          onClick={() => { setSelectedDate(date); setView("day"); }}
          className="flex items-center gap-2 rounded-xl px-1 py-0.5 hover:bg-black/5 dark:hover:bg-white/10"
        >
          <span className={cn("text-[12px] font-semibold uppercase tracking-wide", isToday ? "text-ios-red" : "text-muted")}>
            {weekdayShort(date)}
          </span>
          <span
            className={cn(
              "grid h-7 min-w-7 place-items-center rounded-full px-1 text-[15px] font-semibold tabular-nums",
              isToday && "bg-ios-red text-white",
            )}
          >
            {parseISODate(date).getDate()}
          </span>
        </button>
        <button
          type="button"
          aria-label={`Add task on ${date}`}
          onClick={() => openEditor({ defaults: { date } })}
          className="grid h-7 w-7 place-items-center rounded-full text-ios-blue hover:bg-ios-blue/10"
        >
          <Plus size={16} />
        </button>
      </header>
      {items.length > 0 && (
        <div className="mx-1 mb-2 h-1 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
          <motion.div
            className="h-full rounded-full bg-ios-green"
            initial={false}
            animate={{ width: `${(done / items.length) * 100}%` }}
          />
        </div>
      )}
      <div className="flex min-h-[120px] flex-1 flex-col gap-1.5 overflow-y-auto">
        {items.map((o) => (
          <DraggableWeekCard key={o.key} occ={o} category={cats.get(o.task.categoryId) ?? FALLBACK_CATEGORY} hour12={hour12} />
        ))}
        {!items.length && <p className="py-6 text-center text-[12px] text-muted">Free day</p>}
      </div>
    </motion.section>
  );
}

function DraggableWeekCard({ occ, category, hour12 }: { occ: Occurrence; category: Category; hour12: boolean }) {
  const recurring = isRecurring(occ.task);
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: `week:${occ.key}`,
    data: { occ },
    disabled: recurring,
  });
  const openEditor = useUI((s) => s.openEditor);
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      role="button"
      onClick={() => !recentlyDragged() && openEditor({ taskId: occ.task.id, occurrenceDate: occ.date })}
      onKeyDown={(e) => e.key === "Enter" && openEditor({ taskId: occ.task.id, occurrenceDate: occ.date })}
      className={cn("touch-none", recurring ? "cursor-pointer" : "cursor-grab active:cursor-grabbing", isDragging && "opacity-30")}
    >
      <WeekCard occ={occ} category={category} hour12={hour12} />
    </div>
  );
}

function WeekCard({ occ, category, hour12, dragging }: { occ: Occurrence; category: Category; hour12: boolean; dragging?: boolean }) {
  const toggleComplete = useTaskStore((s) => s.toggleComplete);
  const done = occ.status === "completed";
  return (
    <div
      className={cn("flex items-start gap-2 rounded-xl border-l-[3px] px-2 py-1.5", dragging && "shadow-xl")}
      style={{
        borderLeftColor: category.color,
        background: `color-mix(in srgb, ${category.color} ${done ? 7 : 14}%, var(--glass-strong))`,
      }}
    >
      <Checkbox
        checked={done}
        onChange={() => toggleComplete(occ.task.id, occ.date)}
        color={category.color}
        size={16}
        label={`Mark ${occ.task.title} ${done ? "not done" : "done"}`}
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        <p className={cn("line-clamp-2 text-[12.5px] font-semibold leading-snug", done && "text-muted line-through")}>
          {occ.task.title}
        </p>
        <p className="flex items-center gap-1 text-[11px] font-medium" style={{ color: category.color }}>
          {occ.task.startTime ? formatTime(occ.task.startTime, hour12) : "Anytime"}
          {isRecurring(occ.task) && <Repeat size={10} className="text-muted" />}
        </p>
      </div>
      <PriorityFlag priority={occ.task.priority} size={11} />
    </div>
  );
}

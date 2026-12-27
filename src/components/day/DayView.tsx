"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useRef, useState } from "react";
import type { Occurrence } from "@/types/task";
import { occurrencesOn, sortOccurrences } from "@/lib/recurrence";
import { durationMinutes, snap, todayISO } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";
import { INBOX_ID, TIMELINE_ID, markDragEnd, pxToMinutes, type DragData } from "./dnd";
import { Timeline, type DropPreview } from "./Timeline";
import { InboxPanel } from "./InboxPanel";
import { InboxCard } from "./InboxItem";
import { DaySummary } from "./DaySummary";

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  // Prefer specific inbox items over the containers they sit in.
  const item = hits.find((h) => String(h.id).startsWith("inbox:"));
  if (item) return [item];
  if (hits.length) return hits;
  return closestCenter(args);
};

export function DayView({ date }: { date: string }) {
  const tasks = useTaskStore((s) => s.tasks);
  const moveTask = useTaskStore((s) => s.moveTask);
  const scheduleTask = useTaskStore((s) => s.scheduleTask);
  const unscheduleTask = useTaskStore((s) => s.unscheduleTask);
  const reorderInbox = useTaskStore((s) => s.reorderInbox);
  const workDays = useSettings((s) => s.workDays);
  const hour12 = useSettings((s) => s.hour12);
  const cats = useCategoryMap();
  const now = useNow();
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);

  const today = now ? todayISO(new Date(now)) : "";
  const nowDate = now ? new Date(now) : null;
  const nowMinutes = nowDate ? nowDate.getHours() * 60 + nowDate.getMinutes() : 0;
  const isToday = date === today;

  const occurrences = useMemo(() => sortOccurrences(occurrencesOn(tasks, date, workDays)), [tasks, date, workDays]);

  // Carry over unfinished, unscheduled one-off tasks from earlier days into today's list.
  const { inboxItems, overdueKeys } = useMemo(() => {
    const own = occurrences.filter((o) => !o.task.startTime);
    if (!isToday) return { inboxItems: own, overdueKeys: new Set<string>() };
    const carried: Occurrence[] = tasks
      .filter((t) => t.recurrence.type === "none" && !t.startTime && t.date < date && t.status !== "completed")
      .map((t) => ({ key: `${t.id}:${t.date}`, task: t, date: t.date, status: t.status }));
    const all = [...carried, ...own].sort((a, b) => a.task.order - b.task.order);
    return { inboxItems: all, overdueKeys: new Set(carried.map((c) => c.key)) };
  }, [occurrences, tasks, isToday, date]);

  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<(DragData & { occ: Occurrence }) | null>(null);
  const [preview, setPreview] = useState<DropPreview | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findOcc = (d: DragData) =>
    d.kind === "block"
      ? occurrences.find((o) => o.task.id === d.taskId)
      : inboxItems.find((o) => o.task.id === d.taskId);

  const targetMinutes = (e: DragMoveEvent | DragEndEvent, dur: number): number | null => {
    const translated = e.active.rect.current.translated;
    const el = timelineRef.current;
    if (!translated || !el) return null;
    const top = el.getBoundingClientRect().top;
    const start = snap(pxToMinutes(translated.top - top));
    return Math.max(0, Math.min(24 * 60 - dur, start));
  };

  const onDragStart = (e: DragStartEvent) => {
    const d = e.active.data.current as DragData | undefined;
    if (!d) return;
    const occ = findOcc(d);
    if (occ) setActive({ ...d, occ });
    navigator.vibrate?.(8);
  };

  const onDragMove = (e: DragMoveEvent) => {
    if (!active) return;
    if (e.over?.id !== TIMELINE_ID) return setPreview(null);
    const dur = durationMinutes(active.occ.task.startTime, active.occ.task.endTime) || 30;
    const start = targetMinutes(e, dur);
    if (start === null) return;
    const color = (cats.get(active.occ.task.categoryId) ?? FALLBACK_CATEGORY).color;
    setPreview((p) => (p && p.start === start ? p : { start, duration: dur, color }));
  };

  const onDragEnd = (e: DragEndEvent) => {
    markDragEnd();
    setPreview(null);
    const d = e.active.data.current as DragData | undefined;
    setActive(null);
    if (!d || !e.over) return;
    const overId = String(e.over.id);
    const occ = findOcc(d);
    if (!occ) return;
    const dur = durationMinutes(occ.task.startTime, occ.task.endTime) || 30;

    if (overId === TIMELINE_ID) {
      const start = targetMinutes(e, dur);
      if (start === null) return;
      const hh = String(Math.floor(start / 60)).padStart(2, "0");
      const mm = String(start % 60).padStart(2, "0");
      if (d.kind === "block") moveTask(d.taskId, date, `${hh}:${mm}`);
      else scheduleTask(d.taskId, date, `${hh}:${mm}`);
      return;
    }

    if (d.kind === "block" && (overId === INBOX_ID || overId.startsWith("inbox:"))) {
      unscheduleTask(d.taskId);
      toast({ title: "Moved to Anytime", description: occ.task.title }, 2000);
      return;
    }

    if (d.kind === "inbox" && overId.startsWith("inbox:")) {
      const ids = inboxItems.filter((o) => o.status !== "completed").map((o) => o.task.id);
      const from = ids.indexOf(d.taskId);
      const to = ids.indexOf(overId.slice("inbox:".length));
      if (from !== -1 && to !== -1 && from !== to) reorderInbox(arrayMove(ids, from, to));
    }
  };

  const overlay =
    active &&
    (active.kind === "inbox" ? (
      <div className="w-72">
        <InboxCard occ={active.occ} category={cats.get(active.occ.task.categoryId) ?? FALLBACK_CATEGORY} dragging />
      </div>
    ) : null);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActive(null);
        setPreview(null);
        markDragEnd();
      }}
      autoScroll={{ threshold: { x: 0, y: 0.12 } }}
    >
      <div className="flex h-full min-h-0 gap-4">
        <div className="glass relative min-h-0 flex-1 overflow-hidden rounded-[24px]">
          <Timeline
            date={date}
            occurrences={occurrences}
            isToday={isToday}
            nowMinutes={nowMinutes}
            hour12={hour12}
            preview={preview}
            timelineRef={timelineRef}
          />
        </div>
        {isDesktop && (
          <aside className="flex w-[340px] shrink-0 flex-col gap-4">
            <DaySummary occurrences={occurrences} isToday={isToday} nowMinutes={nowMinutes} hour12={hour12} />
            <InboxPanel date={date} items={inboxItems} overdueKeys={overdueKeys} />
          </aside>
        )}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.32,0.72,0,1)" }}>{overlay}</DragOverlay>
    </DndContext>
  );
}

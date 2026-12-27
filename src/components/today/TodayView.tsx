"use client";

import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, pointerWithin, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent, type DragMoveEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { useMemo, useRef, useState } from "react";
import type { Task } from "@/types/db";
import { isoFromMinutes, localDate, localMinutes, localTime } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { isAvailableTo, isDone, isMine, isOpen, isOverdue } from "@/lib/taskLogic";
import { fromMinutes, snap, todayISO, toMinutes } from "@/lib/time";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { useMembership } from "@/store/session";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { DaySummary } from "./DaySummary";
import { WeekStrip } from "./WeekStrip";
import { PANEL_ID, TIMELINE_ID, markDragEnd, pxToMinutes, type DragData } from "./dnd";
import { PlanCard, PlanPanel, type PanelGroup } from "./PlanPanel";
import { Timeline, type DeadlineMark, type DropPreview } from "./Timeline";
import type { PlanItem } from "./types";

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCenter(args);
};

const PERSONAL_COLOR = "#0A84FF";

export function TodayView({ date }: { date: string }) {
  const tasks = useData((s) => s.tasks);
  const roles = useData((s) => s.roles);
  const plan = useData((s) => s.plan);
  const completePersonal = useData((s) => s.completePersonal);
  const membership = useMembership();
  const uid = membership?.user_id ?? "";
  const hour12 = useSettings((s) => s.hour12);
  const ui = useUI();
  const now = useNow();
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);
  const nowDate = now ? new Date(now) : null;
  const today = nowDate ? todayISO(nowDate) : "";
  const nowMinutes = nowDate ? nowDate.getHours() * 60 + nowDate.getMinutes() : 0;
  const isToday = date === today;
  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);

  const toItem = useMemo(() => (t: Task): PlanItem => {
    const role = t.role_id ? roleMap.get(t.role_id) : undefined;
    const sameDay = t.planned_start && localDate(t.planned_start) === date;
    return {
      key: t.id, id: t.id, title: t.title, notes: t.description,
      startTime: sameDay ? localTime(t.planned_start!) : undefined,
      endTime: sameDay && t.planned_end ? (localDate(t.planned_end) === date ? localTime(t.planned_end) : "24:00") : undefined,
      color: t.is_personal ? PERSONAL_COLOR : role?.color ?? "#8E8E93",
      label: t.is_personal ? "Personal" : role?.name ?? "Task",
      priority: t.priority, status: t.status, done: isDone(t), personal: t.is_personal,
      dueAt: t.due_at, overdue: now ? isOverdue(t, now) : false, recurring: !!t.parent_id,
    };
  }, [roleMap, date, now]);

  const mine = useMemo(() => tasks.filter((t) => isMine(t, uid)), [tasks, uid]);

  const { planned, groups, dayItems, deadlines, overdueCount } = useMemo(() => {
    const planned: PlanItem[] = [];
    const overdue: PlanItem[] = [], dueToday: PlanItem[] = [], upcoming: PlanItem[] = [], anytime: PlanItem[] = [];
    const deadlines: DeadlineMark[] = [];
    for (const t of mine) {
      const item = toItem(t);
      if (item.startTime && item.endTime) { planned.push(item); }
      const dueDay = t.due_at ? localDate(t.due_at) : null;
      if (t.due_at && dueDay === date && isOpen(t)) deadlines.push({ key: t.id, minutes: localMinutes(t.due_at), title: t.title });
      if (item.startTime) continue;
      if (t.planned_start && !isOpen(t)) continue;
      if (!isOpen(t) && !(isDone(t) && t.completed_at && localDate(t.completed_at) === date)) continue;
      if (item.overdue) overdue.push(item);
      else if (dueDay === date) dueToday.push(item);
      else if (dueDay && dueDay > date) { if (isOpen(t)) upcoming.push(item); }
      else if (!dueDay) anytime.push(item);
      else if (isDone(t)) dueToday.push(item);
    }
    planned.sort((a, b) => toMinutes(a.startTime!) - toMinutes(b.startTime!));
    const byDue = (a: PlanItem, b: PlanItem) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "");
    const groups: PanelGroup[] = [
      { id: "overdue", label: "Overdue", items: overdue.sort(byDue), tone: "danger" as const },
      { id: "today", label: "Due this day", items: dueToday.sort(byDue) },
      { id: "anytime", label: "No deadline", items: anytime },
      { id: "upcoming", label: "Coming up", items: upcoming.sort(byDue).slice(0, 15) },
    ].filter((g) => g.items.length);
    const dayItems = [...planned, ...overdue, ...dueToday, ...anytime];
    return { planned, groups, dayItems, deadlines, overdueCount: overdue.length };
  }, [mine, toItem, date]);

  const busyDays = useMemo(() => new Set(mine.filter((t) => isOpen(t) && t.due_at).map((t) => localDate(t.due_at!))), [mine]);

  const available = useMemo(() => tasks.filter((t) => isAvailableTo(t, membership?.role_id ?? null)).length, [tasks, membership?.role_id]);

  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<{ data: DragData; item: PlanItem } | null>(null);
  const [preview, setPreview] = useState<DropPreview | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const findItem = (id: string) => planned.find((i) => i.id === id) ?? groups.flatMap((g) => g.items).find((i) => i.id === id);
  const durOf = (i: PlanItem) => (i.startTime && i.endTime ? toMinutes(i.endTime) - toMinutes(i.startTime) : 60);
  const target = (e: DragMoveEvent | DragEndEvent, dur: number) => {
    const r = e.active.rect.current.translated;
    const el = timelineRef.current;
    if (!r || !el) return null;
    return Math.max(0, Math.min(24 * 60 - dur, snap(pxToMinutes(r.top - el.getBoundingClientRect().top))));
  };

  const run = (p: Promise<unknown>) => p.catch((e) => toast({ title: "Couldn't update", description: friendlyError(e), tone: "error" }));

  const onToggle = (item: PlanItem) => {
    if (item.personal) return void run(completePersonal(item.id, !item.done));
    if (item.status === "submitted" || item.done) return ui.openDetail(item.id);
    ui.openSubmit(item.id);
  };
  const onResize = (item: PlanItem, endMinutes: number) =>
    void run(plan(item.id, isoFromMinutes(date, toMinutes(item.startTime!)), isoFromMinutes(date, endMinutes)));
  const onOpen = (item: PlanItem) => ui.openDetail(item.id);

  const onDragStart = (e: DragStartEvent) => {
    const d = e.active.data.current as DragData | undefined;
    const item = d && findItem(d.taskId);
    if (d && item) setActive({ data: d, item });
    navigator.vibrate?.(8);
  };
  const onDragMove = (e: DragMoveEvent) => {
    if (!active) return;
    if (e.over?.id !== TIMELINE_ID) return setPreview(null);
    const dur = durOf(active.item);
    const start = target(e, dur);
    if (start !== null) setPreview((p) => (p && p.start === start ? p : { start, duration: dur, color: active.item.color }));
  };
  const onDragEnd = (e: DragEndEvent) => {
    markDragEnd();
    setPreview(null);
    const a = active;
    setActive(null);
    if (!a || !e.over) return;
    const dur = durOf(a.item);
    if (e.over.id === TIMELINE_ID) {
      const start = target(e, dur);
      if (start === null) return;
      void run(plan(a.item.id, isoFromMinutes(date, start), isoFromMinutes(date, start + dur)));
    } else if (e.over.id === PANEL_ID && a.data.kind === "block") {
      void run(plan(a.item.id, null, null));
    }
  };

  const onCreateAt = (minutes: number) =>
    ui.openForm({ personal: true, defaults: { planned_start: isoFromMinutes(date, minutes), planned_end: isoFromMinutes(date, minutes + 60) } });

  return (
    <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd}
      onDragCancel={() => { setActive(null); setPreview(null); markDragEnd(); }} autoScroll={{ threshold: { x: 0, y: 0.12 } }}>
      <div className="pb-nav flex h-full min-h-0 flex-col gap-3 lg:flex-row lg:gap-4">
        {!isDesktop && <WeekStrip date={date} today={today} busy={busyDays} onPick={ui.setSelectedDate} />}
        {!isDesktop && (overdueCount > 0 || available > 0 || groups.length > 0) && (
          <button type="button" onClick={() => ui.setView("tasks")}
            className={`flex items-center justify-between gap-3 rounded-[20px] px-4 py-3 text-left ${overdueCount ? "hero-grad-warm" : "hero-grad"}`}>
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">{groups.reduce((n, g) => n + g.items.length, 0)} to plan{overdueCount ? ` · ${overdueCount} overdue` : ""}</span>
              <span className="block text-[12px] text-white/80">{available ? `${available} open for your role · ` : ""}Hold & drag onto the timeline to plan</span>
            </span>
            <span className="shrink-0 rounded-full bg-white/20 px-3 py-1.5 text-[12.5px] font-bold">Open →</span>
          </button>
        )}
        <div className="card relative min-h-0 flex-1 overflow-hidden rounded-[24px]">
          <Timeline date={date} items={planned} deadlines={deadlines} isToday={isToday} nowMinutes={nowMinutes} hour12={hour12} preview={preview}
            timelineRef={timelineRef} onCreateAt={onCreateAt} onToggle={onToggle} onResize={onResize} onOpen={onOpen} />
        </div>
        {isDesktop && (
          <aside className="flex w-[340px] shrink-0 flex-col gap-4">
            <DaySummary items={dayItems} planned={planned} overdue={overdueCount} isToday={isToday} nowMinutes={nowMinutes} hour12={hour12} onOpen={onOpen} />
            <PlanPanel date={date} groups={groups} availableCount={available} onToggle={onToggle} onOpen={onOpen} />
          </aside>
        )}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.32,0.72,0,1)" }}>
        {active?.data.kind === "panel" ? <div className="w-72"><PlanCard item={active.item} dragging /></div> : null}
      </DragOverlay>
    </DndContext>
  );
}

export { fromMinutes };

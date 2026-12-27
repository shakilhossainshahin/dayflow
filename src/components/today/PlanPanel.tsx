"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { AnimatePresence, motion } from "framer-motion";
import { ListTodo, Sparkles } from "lucide-react";
import { Checkbox } from "@/components/ui/Checkbox";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { DueBadge } from "@/components/shared/bits";
import { QuickAdd } from "@/components/shared/QuickAdd";
import { cn } from "@/lib/cn";
import { useUI } from "@/store/ui";
import { PANEL_ID, recentlyDragged, type DragData } from "./dnd";
import type { PlanItem } from "./types";

export interface PanelGroup { id: string; label: string; items: PlanItem[]; tone?: "danger" }

export function PlanCard({ item, dragging, onToggle }: { item: PlanItem; dragging?: boolean; onToggle?: (i: PlanItem) => void }) {
  return (
    <div className={cn("flex items-center gap-2.5 rounded-2xl px-2.5 py-2", dragging ? "glass-strong scale-[1.03] shadow-xl" : "hover:bg-black/[0.035] dark:hover:bg-white/[0.05]")}>
      <Checkbox
        checked={item.done || item.status === "submitted"}
        onChange={() => onToggle?.(item)}
        color={item.status === "submitted" ? "#FF9F0A" : item.color}
        label={item.personal ? `Mark ${item.title} done` : `Submit ${item.title}`}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[14px] font-medium", item.done && "text-muted line-through")}>{item.title}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: item.color }} />{item.label}</span>
          {item.dueAt && <DueBadge due={item.dueAt} done={item.done} small />}
        </p>
      </div>
      <PriorityFlag priority={item.priority} />
    </div>
  );
}

function DraggablePlanCard({ item, onToggle, onOpen }: { item: PlanItem; onToggle: (i: PlanItem) => void; onOpen: (i: PlanItem) => void }) {
  const data: DragData = { kind: "panel", taskId: item.id };
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `panel:${item.key}`, data, disabled: item.done });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      role="button"
      aria-label={`${item.title}. Drag onto the timeline to plan it.`}
      onClick={() => !recentlyDragged() && onOpen(item)}
      onKeyDown={(e) => e.key === "Enter" && onOpen(item)}
      className={cn("cursor-grab touch-none active:cursor-grabbing", isDragging && "opacity-30")}
    >
      <PlanCard item={item} onToggle={onToggle} />
    </div>
  );
}

export function PlanPanel({ date, groups, availableCount, onToggle, onOpen }: {
  date: string; groups: PanelGroup[]; availableCount: number; onToggle: (i: PlanItem) => void; onOpen: (i: PlanItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: PANEL_ID });
  const setView = useUI((s) => s.setView);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <section ref={setNodeRef} aria-label="Tasks to plan" className={cn("glass flex min-h-0 flex-1 flex-col rounded-[22px] p-3 transition", isOver && "ring-2 ring-ios-blue/40")}>
      <header className="flex items-center justify-between px-1.5 pb-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <ListTodo size={16} className="text-ios-blue" /> To plan
          <span className="rounded-full bg-black/5 px-1.5 text-[11px] font-semibold text-muted dark:bg-white/10">{total}</span>
        </h3>
        <span className="text-[11px] text-muted">Drag onto the timeline</span>
      </header>
      <QuickAdd date={date} className="mb-2" />
      {availableCount > 0 && (
        <button type="button" onClick={() => setView("tasks")} className="mb-2 flex items-center gap-2 rounded-2xl bg-ios-purple/10 px-3 py-2 text-left text-[12.5px] font-semibold text-ios-purple">
          <Sparkles size={14} /> {availableCount} new task{availableCount > 1 ? "s" : ""} open to your role — take one
        </button>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.id} className="mb-1">
            <p className={cn("px-2 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-wide", g.tone === "danger" ? "text-ios-red" : "text-muted")}>{g.label}</p>
            <AnimatePresence initial={false}>
              {g.items.map((it) => (
                <motion.div key={it.key} layout exit={{ opacity: 0, height: 0 }}>
                  <DraggablePlanCard item={it} onToggle={onToggle} onOpen={onOpen} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ))}
        {!total && <p className="px-2 py-6 text-center text-[13px] text-muted">All planned. Drop a block here to unplan it.</p>}
      </div>
    </section>
  );
}

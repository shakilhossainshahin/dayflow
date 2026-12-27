"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { AnimatePresence, motion } from "framer-motion";
import { Inbox } from "lucide-react";
import type { Occurrence } from "@/types/task";
import { QuickAdd } from "@/components/shared/QuickAdd";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";
import { cn } from "@/lib/cn";
import { INBOX_ID } from "./dnd";
import { InboxItem } from "./InboxItem";

interface Props { date: string; items: Occurrence[]; overdueKeys: Set<string> }

export function InboxPanel({ date, items, overdueKeys }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: INBOX_ID });
  const cats = useCategoryMap();
  const open = items.filter((o) => o.status !== "completed");
  const done = items.filter((o) => o.status === "completed");

  return (
    <section
      ref={setNodeRef}
      aria-label="Unscheduled tasks"
      className={cn("glass flex min-h-0 flex-col rounded-[22px] p-3 transition", isOver && "ring-2 ring-ios-blue/40")}
    >
      <header className="flex items-center justify-between px-1.5 pb-2">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          <Inbox size={16} className="text-ios-blue" /> Anytime
          <span className="rounded-full bg-black/5 px-1.5 text-[11px] font-semibold text-muted dark:bg-white/10">{open.length}</span>
        </h3>
        <span className="text-[11px] text-muted">Drag onto the timeline</span>
      </header>
      <QuickAdd date={date} className="mb-2" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SortableContext items={open.map((o) => `inbox:${o.task.id}`)} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col">
            <AnimatePresence initial={false}>
              {open.map((o) => (
                <motion.div key={o.key} layout exit={{ opacity: 0, height: 0 }} transition={{ type: "spring", stiffness: 500, damping: 40 }}>
                  <InboxItem occ={o} category={cats.get(o.task.categoryId) ?? FALLBACK_CATEGORY} overdue={overdueKeys.has(o.key)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </ul>
        </SortableContext>
        {!open.length && (
          <p className="px-2 py-6 text-center text-[13px] text-muted">
            Nothing waiting. Drop a block here to unschedule it.
          </p>
        )}
        {done.length > 0 && (
          <div className="mt-2 border-t hairline pt-2">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Done</p>
            <ul>
              {done.map((o) => (
                <InboxItem key={o.key} occ={o} category={cats.get(o.task.categoryId) ?? FALLBACK_CATEGORY} sortable={false} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

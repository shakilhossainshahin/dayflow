"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, Inbox as InboxIcon } from "lucide-react";
import { useMemo } from "react";
import type { Occurrence } from "@/types/task";
import { QuickAdd } from "@/components/shared/QuickAdd";
import { InboxCard } from "@/components/day/InboxItem";
import { FALLBACK_CATEGORY, useCategoryMap } from "@/components/shared/useCategoryMap";
import { formatDateShort, relativeDayLabel, todayISO } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";

/** Every unscheduled one-off task, grouped by when it's due. */
export function InboxView({ date }: { date: string }) {
  const tasks = useTaskStore((s) => s.tasks);
  const openEditor = useUI((s) => s.openEditor);
  const cats = useCategoryMap();
  const now = useNow();
  const today = now ? todayISO(new Date(now)) : date;

  const groups = useMemo(() => {
    const items: Occurrence[] = tasks
      .filter((t) => !t.startTime && t.recurrence.type === "none")
      .map((t) => ({ key: `${t.id}:${t.date}`, task: t, date: t.date, status: t.status }))
      .sort((a, b) => a.date.localeCompare(b.date) || a.task.order - b.task.order);
    const open = items.filter((o) => o.status !== "completed");
    return [
      { id: "overdue", label: "Overdue", items: open.filter((o) => o.date < today) },
      { id: "today", label: "Today", items: open.filter((o) => o.date === today) },
      { id: "upcoming", label: "Upcoming", items: open.filter((o) => o.date > today) },
      { id: "done", label: "Completed", items: items.filter((o) => o.status === "completed").slice(-20).reverse() },
    ].filter((g) => g.items.length);
  }, [tasks, today]);

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-4 overflow-y-auto pb-28 lg:pb-8">
      <div className="glass rounded-[22px] p-3">
        <QuickAdd date={date} autoFocus={false} />
        <p className="px-2 pt-2 text-[11.5px] text-muted">
          Tip: <kbd className="font-mono">#work</kbd> category, <kbd className="font-mono">!high</kbd> priority,{" "}
          <kbd className="font-mono">tomorrow 3pm 45m</kbd> to schedule, <kbd className="font-mono">daily</kbd> to repeat.
        </p>
      </div>
      {!groups.length && (
        <div className="glass grid place-items-center gap-2 rounded-[22px] px-6 py-16 text-center">
          <InboxIcon size={34} className="text-ios-blue" strokeWidth={1.5} />
          <p className="text-[17px] font-semibold">Inbox zero</p>
          <p className="max-w-xs text-[13px] text-muted">Tasks without a time land here. Capture anything, schedule it later.</p>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.id} className="glass rounded-[22px] p-2">
          <h3 className={`px-3 pb-1 pt-2 text-[13px] font-semibold ${g.id === "overdue" ? "text-ios-red" : "text-muted"}`}>
            {g.label} <span className="font-normal">· {g.items.length}</span>
          </h3>
          <ul>
            <AnimatePresence initial={false}>
              {g.items.map((o) => (
                <motion.li
                  key={o.key}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="group flex items-center"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => openEditor({ taskId: o.task.id, occurrenceDate: o.date })}
                  >
                    <InboxCard occ={o} category={cats.get(o.task.categoryId) ?? FALLBACK_CATEGORY} overdue={g.id === "overdue"} />
                  </button>
                  {g.id !== "done" && (
                    <button
                      type="button"
                      onClick={() =>
                        openEditor({ taskId: o.task.id, occurrenceDate: o.date, defaults: { startTime: "09:00", endTime: "09:30" } })
                      }
                      className="mr-2 flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold text-ios-blue hover:bg-ios-blue/10"
                    >
                      <CalendarClock size={13} />
                      {relativeDayLabel(o.date, today) ?? formatDateShort(o.date)}
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}

"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarClock, GripVertical } from "lucide-react";
import type { Category, Occurrence } from "@/types/task";
import { Checkbox } from "@/components/ui/Checkbox";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { recentlyDragged, type DragData } from "./dnd";

interface Props { occ: Occurrence; category: Category; overdue?: boolean; sortable?: boolean }

export function InboxCard({ occ, category, overdue, dragging }: Omit<Props, "sortable"> & { dragging?: boolean }) {
  const toggleComplete = useTaskStore((s) => s.toggleComplete);
  const done = occ.status === "completed";
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-2xl px-2.5 py-2.5 transition",
        dragging ? "glass-strong scale-[1.03] shadow-xl" : "hover:bg-black/[0.035] dark:hover:bg-white/[0.05]",
      )}
    >
      <Checkbox
        checked={done}
        onChange={() => toggleComplete(occ.task.id, occ.date)}
        color={category.color}
        label={`Mark ${occ.task.title} ${done ? "not done" : "done"}`}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[14px] font-medium", done && "text-muted line-through")}>{occ.task.title}</p>
        <p className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: category.color }} />
          {category.name}
          {overdue && <span className="font-semibold text-ios-red">· Overdue</span>}
        </p>
      </div>
      <PriorityFlag priority={occ.task.priority} />
    </div>
  );
}

export function InboxItem({ occ, category, overdue, sortable = true }: Props) {
  const data: DragData = { kind: "inbox", taskId: occ.task.id, date: occ.date };
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: `inbox:${occ.task.id}`,
    data,
    disabled: !sortable,
  });
  const openEditor = useUI((s) => s.openEditor);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition, opacity: isDragging ? 0.3 : 1 }}
      className="group relative list-none"
    >
      <div
        {...attributes}
        {...listeners}
        role="button"
        aria-label={`${occ.task.title}. Drag onto the timeline to schedule.`}
        onClick={() => !recentlyDragged() && openEditor({ taskId: occ.task.id, occurrenceDate: occ.date })}
        onKeyDown={(e) => e.key === "Enter" && openEditor({ taskId: occ.task.id, occurrenceDate: occ.date })}
        className="cursor-grab touch-none active:cursor-grabbing"
      >
        <InboxCard occ={occ} category={category} overdue={overdue} />
      </div>
      <span className="pointer-events-none absolute right-8 top-1/2 hidden -translate-y-1/2 items-center gap-1 text-muted group-hover:flex">
        <CalendarClock size={13} />
        <GripVertical size={13} />
      </span>
    </li>
  );
}

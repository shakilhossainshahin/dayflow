"use client";

import { CornerDownLeft, Plus } from "lucide-react";
import { useState } from "react";
import { parseQuickAdd } from "@/lib/quick-add";
import { formatDateShort, formatTime } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { cn } from "@/lib/cn";

interface Props { date: string; placeholder?: string; className?: string; autoFocus?: boolean }

export function QuickAdd({ date, placeholder = "Add a task…  try “Gym 7am 45m #health”", className, autoFocus }: Props) {
  const [value, setValue] = useState("");
  const categories = useTaskStore((s) => s.categories);
  const addTask = useTaskStore((s) => s.addTask);
  const hour12 = useSettings((s) => s.hour12);

  const submit = () => {
    if (!value.trim()) return;
    const p = parseQuickAdd(value, date, categories);
    if (!p.title) return;
    addTask({
      title: p.title,
      date: p.date,
      startTime: p.startTime,
      endTime: p.endTime,
      priority: p.priority,
      categoryId: p.categoryId,
      recurrence: p.recurrence ? { type: p.recurrence } : undefined,
    });
    const when = p.startTime ? `${formatDateShort(p.date)} · ${formatTime(p.startTime, hour12)}` : `${formatDateShort(p.date)} · Inbox`;
    toast({ title: `Added “${p.title}”`, description: when }, 2500);
    setValue("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={cn(
        "group flex items-center gap-2 rounded-2xl bg-black/[0.04] px-3 py-2.5 transition focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgb(10_132_255/0.25)] dark:bg-white/[0.06] dark:focus-within:bg-white/10",
        className,
      )}
    >
      <Plus size={18} className="shrink-0 text-ios-blue" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label="Quick add task"
        autoFocus={autoFocus}
        className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted/80"
      />
      {value && (
        <button type="submit" aria-label="Add task" className="text-muted hover:text-ios-blue">
          <CornerDownLeft size={16} />
        </button>
      )}
    </form>
  );
}

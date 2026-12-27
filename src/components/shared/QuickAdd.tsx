"use client";

import { CornerDownLeft, Plus } from "lucide-react";
import { useState } from "react";
import { isoFromLocal } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { parseQuickAdd } from "@/lib/quick-add";
import { formatDateShort, formatTime } from "@/lib/time";
import { useData } from "@/store/data";
import { useSettings } from "@/store/settings";
import { useSession } from "@/store/session";
import { toast } from "@/store/toasts";
import { cn } from "@/lib/cn";

/** Natural-language capture for personal tasks: “Call bank tomorrow 3pm 30m !high” */
export function QuickAdd({ date, placeholder = "Add a personal task…  “Call bank 3pm 30m”", className, autoFocus }: {
  date: string; placeholder?: string; className?: string; autoFocus?: boolean;
}) {
  const [value, setValue] = useState("");
  const createTask = useData((s) => s.createTask);
  const hour12 = useSettings((s) => s.hour12);
  const uid = useSession((s) => s.user?.id);

  const submit = async () => {
    const p = parseQuickAdd(value, date, []);
    if (!p.title || !uid) return;
    try {
      await createTask({
        title: p.title,
        is_personal: true,
        assignee_id: uid,
        priority: p.priority ?? "medium",
        planned_start: p.startTime ? isoFromLocal(p.date, p.startTime) : null,
        planned_end: p.endTime ? isoFromLocal(p.date, p.endTime) : null,
        due_at: p.startTime ? null : isoFromLocal(p.date, "23:59"),
        requires_review: false,
        ...(p.recurrence ? { is_template: true, recurrence: p.recurrence, instance_date: p.date, plan_start_time: p.startTime ?? null, plan_end_time: p.endTime ?? null, due_time: p.startTime ? null : "23:59" } : {}),
      });
      toast({ title: `Added “${p.title}”`, description: p.startTime ? `${formatDateShort(p.date)} · ${formatTime(p.startTime, hour12)}` : formatDateShort(p.date) }, 2500);
      setValue("");
    } catch (e) {
      toast({ title: "Couldn't add task", description: friendlyError(e), tone: "error" });
    }
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void submit(); }}
      className={cn("flex items-center gap-2 rounded-2xl bg-black/[0.04] px-3 py-2.5 transition focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgb(10_132_255/0.25)] dark:bg-white/[0.06] dark:focus-within:bg-white/10", className)}
    >
      <Plus size={18} className="shrink-0 text-ios-blue" />
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label="Quick add personal task" autoFocus={autoFocus}
        className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted/80" />
      {value && <button type="submit" aria-label="Add" className="text-muted hover:text-ios-blue"><CornerDownLeft size={16} /></button>}
    </form>
  );
}

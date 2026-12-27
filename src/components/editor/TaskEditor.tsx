"use client";

import { Bell, CalendarDays, Clock, Copy, Repeat, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import type { Priority, ReminderMinutes, RecurrenceType, Task, TaskStatus } from "@/types/task";
import { Sheet } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { findConflicts } from "@/lib/conflicts";
import { isRecurring, occurrencesOn, statusOn } from "@/lib/recurrence";
import { durationMinutes, formatDuration, fromMinutes, isValidTime, toMinutes } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

const DURATIONS = [15, 30, 45, 60, 90, 120];

export function TaskEditor() {
  const editor = useUI((s) => s.editor);
  const closeEditor = useUI((s) => s.closeEditor);
  const task = useTaskStore((s) => (editor.taskId ? s.tasks.find((t) => t.id === editor.taskId) : undefined));
  // Re-mount the form for every opening so its state starts fresh.
  const formKey = `${editor.taskId ?? "new"}:${editor.occurrenceDate ?? ""}:${editor.open}`;
  return (
    <Sheet open={editor.open} onClose={closeEditor} title={task ? "Edit task" : "New task"}>
      {editor.open && <EditorForm key={formKey} task={task} />}
    </Sheet>
  );
}

function Field({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-1.5 text-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-[12px] font-medium text-muted">{label}</p>
        {children}
      </div>
    </div>
  );
}

const inputCls =
  "rounded-xl bg-black/[0.05] px-3 py-2 text-[14px] outline-none transition focus:bg-white focus:shadow-[0_0_0_3px_rgb(10_132_255/0.25)] dark:bg-white/[0.08] dark:focus:bg-white/10";

function Chip({ active, onClick, children, color }: { active: boolean; onClick: () => void; children: React.ReactNode; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition",
        active ? "text-white shadow-sm" : "bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]",
      )}
      style={active ? { background: color ?? "var(--color-ios-blue)" } : undefined}
    >
      {color && !active && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {children}
    </button>
  );
}

function EditorForm({ task }: { task?: Task }) {
  const editor = useUI((s) => s.editor);
  const closeEditor = useUI((s) => s.closeEditor);
  const selectedDate = useUI((s) => s.selectedDate);
  const store = useTaskStore();
  const workDays = useSettings((s) => s.workDays);
  const d = editor.defaults ?? {};
  const occDate = editor.occurrenceDate ?? task?.date ?? d.date ?? selectedDate;

  const [title, setTitle] = useState(task?.title ?? d.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [date, setDate] = useState(task?.date ?? d.date ?? selectedDate);
  const initialStart = task?.startTime ?? d.startTime;
  const [scheduled, setScheduled] = useState(Boolean(initialStart));
  const [start, setStart] = useState(initialStart ?? "09:00");
  const [end, setEnd] = useState(task?.endTime ?? d.endTime ?? fromMinutes(toMinutes(initialStart ?? "09:00") + 30));
  const [priority, setPriority] = useState<Priority>(task?.priority ?? d.priority ?? "medium");
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? d.categoryId ?? store.categories[0]?.id ?? "");
  const [recurrence, setRecurrence] = useState<RecurrenceType>(task?.recurrence.type ?? "none");
  const [until, setUntil] = useState(task?.recurrence.until ?? "");
  const [reminder, setReminder] = useState<ReminderMinutes>(task?.reminderMinutesBefore ?? d.reminderMinutesBefore ?? 0);
  const [status, setStatus] = useState<TaskStatus>(task ? statusOn(task, occDate) : "pending");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [touched, setTouched] = useState(false);

  const timesValid = !scheduled || (isValidTime(start) && isValidTime(end) && toMinutes(end) > toMinutes(start));
  const titleValid = title.trim().length > 0;
  const dur = scheduled ? durationMinutes(start, end) : 0;

  // Live overlap warning
  const overlaps = useMemo(() => {
    if (!scheduled || !timesValid) return [];
    const others = occurrencesOn(store.tasks, recurrence === "none" ? date : occDate, workDays).filter(
      (o) => o.task.id !== task?.id,
    );
    const probe = { key: "probe", date, status: "pending" as const, task: { ...(task ?? ({} as Task)), id: "probe", startTime: start, endTime: end } };
    const keys = findConflicts([...others, probe as never]);
    return keys.has("probe") ? others.filter((o) => keys.has(o.key) && o.task.startTime && toMinutes(o.task.startTime) < toMinutes(end) && toMinutes(o.task.endTime!) > toMinutes(start)) : [];
  }, [scheduled, timesValid, store.tasks, date, occDate, recurrence, workDays, task, start, end]);

  const setDuration = (m: number) => setEnd(fromMinutes(Math.min(24 * 60, toMinutes(start) + m)));
  const onStartChange = (v: string) => {
    const keep = durationMinutes(start, end) || 30;
    setStart(v);
    if (isValidTime(v)) setEnd(fromMinutes(Math.min(24 * 60, toMinutes(v) + keep)));
  };

  const save = () => {
    setTouched(true);
    if (!titleValid || !timesValid) return;
    const payload: Partial<Task> = {
      title: title.trim(),
      notes: notes.trim() || undefined,
      date,
      startTime: scheduled ? start : undefined,
      endTime: scheduled ? end : undefined,
      priority,
      categoryId,
      recurrence: recurrence === "none" ? { type: "none" } : { type: recurrence, until: until || undefined },
      reminderMinutesBefore: scheduled ? reminder : 0,
    };
    if (task) {
      store.updateTask(task.id, payload);
      const updated = useTaskStore.getState().tasks.find((t) => t.id === task.id);
      if (updated && statusOn(updated, occDate) !== status) store.setStatus(task.id, occDate, status);
    } else {
      const created = store.addTask({ ...payload, title: payload.title!, status: recurrence === "none" ? status : "pending" });
      if (recurrence !== "none" && status !== "pending") store.setStatus(created.id, date, status);
    }
    closeEditor();
  };

  const remove = (scope: "one" | "all") => {
    if (!task) return;
    if (scope === "one") {
      store.skipOccurrence(task.id, occDate);
      toast({ title: "Removed from this day", description: task.title, action: { label: "Undo", onClick: () => store.restoreTask(task) } });
    } else {
      store.deleteTask(task.id);
      toast({ title: "Task deleted", description: task.title, action: { label: "Undo", onClick: () => store.restoreTask(task) } });
    }
    closeEditor();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col"
    >
      <div className="px-5 pb-2">
        <input
          autoFocus={!task}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you need to do?"
          aria-label="Title"
          aria-invalid={touched && !titleValid}
          className="w-full bg-transparent py-2 text-[22px] font-semibold tracking-tight outline-none placeholder:text-muted/60"
        />
        {touched && !titleValid && <p className="text-[12px] text-ios-red">Give the task a title.</p>}
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes"
          aria-label="Notes"
          rows={2}
          className="w-full resize-none bg-transparent text-[14px] text-muted outline-none placeholder:text-muted/60"
        />
      </div>

      <div className="divide-y hairline border-t hairline px-5">
        <Field icon={<CalendarDays size={17} />} label={recurrence === "none" ? "Date" : "Starts on"}>
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={inputCls} aria-label="Date" />
            <Segmented
              size="sm"
              value={scheduled ? "time" : "any"}
              onChange={(v) => setScheduled(v === "time")}
              options={[{ value: "any", label: "Anytime" }, { value: "time", label: "Set time" }]}
            />
          </div>
        </Field>

        {scheduled && (
          <Field icon={<Clock size={17} />} label={`Time · ${formatDuration(dur)}`}>
            <div className="flex items-center gap-2">
              <input type="time" step={300} value={start} onChange={(e) => onStartChange(e.target.value)} className={inputCls} aria-label="Start time" />
              <span className="text-muted">→</span>
              <input type="time" step={300} value={end === "24:00" ? "23:59" : end} onChange={(e) => setEnd(e.target.value)} className={inputCls} aria-label="End time" />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DURATIONS.map((m) => (
                <Chip key={m} active={dur === m} onClick={() => setDuration(m)}>{formatDuration(m)}</Chip>
              ))}
            </div>
            {!timesValid && <p className="mt-1.5 text-[12px] text-ios-red">End time must be after the start (same day).</p>}
            {overlaps.length > 0 && (
              <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-ios-orange/10 px-2.5 py-1.5 text-[12px] font-medium text-ios-orange">
                <TriangleAlert size={13} /> Overlaps with {overlaps.map((o) => `“${o.task.title}”`).join(", ")}
              </p>
            )}
          </Field>
        )}

        <Field icon={<span className="block h-[17px] w-[17px] rounded-full border-2 border-current" />} label="Category">
          <div className="flex flex-wrap gap-1.5">
            {store.categories.map((c) => (
              <Chip key={c.id} active={categoryId === c.id} onClick={() => setCategoryId(c.id)} color={c.color}>{c.name}</Chip>
            ))}
          </div>
        </Field>

        <Field icon={<span className="text-[15px] font-bold leading-none">!</span>} label="Priority">
          <Segmented
            value={priority}
            onChange={setPriority}
            options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]}
          />
        </Field>

        <Field icon={<Repeat size={17} />} label="Repeat">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={recurrence}
              onChange={setRecurrence}
              options={[{ value: "none", label: "Never" }, { value: "daily", label: "Daily" }, { value: "weekdays", label: "Work days" }]}
            />
            {recurrence !== "none" && (
              <label className="flex items-center gap-1.5 text-[12px] text-muted">
                until
                <input type="date" value={until} min={date} onChange={(e) => setUntil(e.target.value)} className={cn(inputCls, "py-1.5 text-[13px]")} aria-label="Repeat until" />
              </label>
            )}
          </div>
        </Field>

        {scheduled && (
          <Field icon={<Bell size={17} />} label="Reminder">
            <div className="flex flex-wrap gap-1.5">
              {([0, 5, 10, 15] as ReminderMinutes[]).map((m) => (
                <Chip key={m} active={reminder === m} onClick={() => setReminder(m)}>{m === 0 ? "None" : `${m} min before`}</Chip>
              ))}
            </div>
          </Field>
        )}

        <Field icon={<span className="block h-[17px] w-[17px] rounded-full border-2 border-dashed border-current" />} label={task && isRecurring(task) ? "Status (this day)" : "Status"}>
          <Segmented
            value={status}
            onChange={setStatus}
            options={[{ value: "pending", label: "To do" }, { value: "in_progress", label: "In progress" }, { value: "completed", label: "Done" }]}
          />
        </Field>
      </div>

      <div className="sticky bottom-0 flex items-center gap-2 border-t hairline bg-[var(--glass-strong)] px-5 py-3 backdrop-blur-xl">
        {task && !confirmDelete && (
          <>
            <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete" className="grid h-10 w-10 place-items-center rounded-full text-ios-red hover:bg-ios-red/10">
              <Trash2 size={18} />
            </button>
            <button
              type="button"
              aria-label="Duplicate"
              onClick={() => { store.duplicateTask(task.id, occDate); toast({ title: "Duplicated", description: task.title }, 2000); closeEditor(); }}
              className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-black/5 dark:hover:bg-white/10"
            >
              <Copy size={17} />
            </button>
          </>
        )}
        {task && confirmDelete && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isRecurring(task) ? (
              <>
                <button type="button" onClick={() => remove("one")} className="rounded-full bg-ios-red/10 px-3 py-2 text-[13px] font-semibold text-ios-red">This day</button>
                <button type="button" onClick={() => remove("all")} className="rounded-full bg-ios-red px-3 py-2 text-[13px] font-semibold text-white">Whole series</button>
              </>
            ) : (
              <button type="button" onClick={() => remove("all")} className="rounded-full bg-ios-red px-3 py-2 text-[13px] font-semibold text-white">Delete task</button>
            )}
            <button type="button" onClick={() => setConfirmDelete(false)} className="px-2 text-[13px] text-muted">Cancel</button>
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={closeEditor} className="rounded-full px-4 py-2.5 text-[14px] font-semibold text-muted hover:bg-black/5 dark:hover:bg-white/10">
            Cancel
          </button>
          <button type="submit" className="rounded-full bg-ios-blue px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_4px_14px_rgb(10_132_255/0.35)] transition active:scale-95">
            {task ? "Save" : "Add task"}
          </button>
        </div>
      </div>
    </form>
  );
}

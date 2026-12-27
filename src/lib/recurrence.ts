import type { Occurrence, Task, TaskStatus } from "@/types/task";
import { dayOfWeek, toMinutes } from "./time";

export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5]; // Mon–Fri

export function isRecurring(task: Task): boolean {
  return task.recurrence.type !== "none";
}

export function occursOn(task: Task, date: string, workDays: number[] = DEFAULT_WORK_DAYS): boolean {
  const { type, until } = task.recurrence;
  if (type === "none") return task.date === date;
  if (date < task.date) return false;
  if (until && date > until) return false;
  if (task.skippedDates?.includes(date)) return false;
  if (type === "daily") return true;
  return workDays.includes(dayOfWeek(date));
}

export function statusOn(task: Task, date: string): TaskStatus {
  if (!isRecurring(task)) return task.status;
  return task.occurrenceStatus?.[date] ?? "pending";
}

export function occurrencesOn(
  tasks: Task[],
  date: string,
  workDays: number[] = DEFAULT_WORK_DAYS,
): Occurrence[] {
  return tasks
    .filter((t) => occursOn(t, date, workDays))
    .map((task) => ({ key: `${task.id}:${date}`, task, date, status: statusOn(task, date) }));
}

export function sortOccurrences(list: Occurrence[]): Occurrence[] {
  return [...list].sort((a, b) => {
    const as = a.task.startTime, bs = b.task.startTime;
    if (as && bs) return toMinutes(as) - toMinutes(bs) || a.task.title.localeCompare(b.task.title);
    if (as) return -1;
    if (bs) return 1;
    return a.task.order - b.task.order;
  });
}

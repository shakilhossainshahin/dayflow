export type Priority = "high" | "medium" | "low";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type ReminderMinutes = 0 | 5 | 10 | 15;
export type RecurrenceType = "none" | "daily" | "weekdays";

export interface Recurrence {
  type: RecurrenceType;
  /** Last date (inclusive, YYYY-MM-DD) the series repeats on. */
  until?: string;
}

export interface Category {
  id: string;
  name: string;
  /** Hex color, e.g. #0A84FF */
  color: string;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  /** YYYY-MM-DD. For recurring tasks this is the first day of the series. */
  date: string;
  /** HH:mm (24h). Undefined = unscheduled (lives in the Inbox for `date`). */
  startTime?: string;
  /** HH:mm (24h), always after startTime on the same day. "24:00" = midnight. */
  endTime?: string;
  priority: Priority;
  categoryId: string;
  /** Status for one-off tasks. Recurring tasks use `occurrenceStatus`. */
  status: TaskStatus;
  recurrence: Recurrence;
  /** Per-day status for recurring tasks, keyed by YYYY-MM-DD. */
  occurrenceStatus?: Record<string, TaskStatus>;
  /** Days removed from a recurring series ("delete this day only"). */
  skippedDates?: string[];
  reminderMinutesBefore: ReminderMinutes;
  /** Manual sort position for unscheduled tasks. */
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** One concrete appearance of a task on a given day. */
export interface Occurrence {
  key: string; // `${task.id}:${date}`
  task: Task;
  date: string;
  status: TaskStatus;
}

export type NewTaskInput = Partial<Omit<Task, "id" | "createdAt" | "updatedAt">> & {
  title: string;
};

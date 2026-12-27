"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Category, NewTaskInput, Task, TaskStatus } from "@/types/task";
import { appStorage } from "./adapters/storage";
import { CATEGORY_COLORS, DEFAULT_CATEGORIES } from "./defaults";
import { createId } from "@/lib/id";
import { isRecurring } from "@/lib/recurrence";
import { addDays, fromMinutes, toMinutes } from "@/lib/time";

export interface ExportFile {
  app: "dayflow";
  version: 1;
  exportedAt: string;
  tasks: Task[];
  categories: Category[];
}

interface TaskState {
  tasks: Task[];
  categories: Category[];
  seeded: boolean;

  addTask: (input: NewTaskInput) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  restoreTask: (task: Task) => void;
  /** Remove one day from a recurring series. */
  skipOccurrence: (id: string, date: string) => void;
  setStatus: (id: string, date: string, status: TaskStatus) => void;
  toggleComplete: (id: string, date: string) => void;
  /** Move a block in time (and optionally to another day), keeping its duration. */
  moveTask: (id: string, date: string, startTime: string) => void;
  resizeTask: (id: string, endTime: string) => void;
  scheduleTask: (id: string, date: string, startTime: string, minutes?: number) => void;
  unscheduleTask: (id: string) => void;
  reorderInbox: (orderedIds: string[]) => void;
  duplicateTask: (id: string, date?: string) => Task | undefined;

  addCategory: (name: string, color?: string) => Category;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  exportData: () => ExportFile;
  importData: (data: unknown) => { ok: true; count: number } | { ok: false; error: string };
  seedDemo: (today: string) => void;
  clearAll: () => void;
}

const now = () => new Date().toISOString();

function buildTask(input: NewTaskInput, order: number): Task {
  const t = now();
  return {
    id: createId(),
    title: input.title.trim() || "Untitled",
    notes: input.notes,
    date: input.date ?? "",
    startTime: input.startTime,
    endTime: input.endTime,
    priority: input.priority ?? "medium",
    categoryId: input.categoryId ?? DEFAULT_CATEGORIES[0].id,
    status: input.status ?? "pending",
    recurrence: input.recurrence ?? { type: "none" },
    occurrenceStatus: input.occurrenceStatus,
    skippedDates: input.skippedDates,
    reminderMinutesBefore: input.reminderMinutesBefore ?? 0,
    order: input.order ?? order,
    createdAt: t,
    updatedAt: t,
  };
}

function isTask(x: unknown): x is Task {
  if (!x || typeof x !== "object") return false;
  const t = x as Record<string, unknown>;
  return typeof t.id === "string" && typeof t.title === "string" && typeof t.date === "string";
}

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => {
      const patchTask = (id: string, fn: (t: Task) => Partial<Task>) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...fn(t), updatedAt: now() } : t)),
        }));

      return {
        tasks: [],
        categories: DEFAULT_CATEGORIES,
        seeded: false,

        addTask: (input) => {
          const maxOrder = Math.max(0, ...get().tasks.map((t) => t.order));
          const task = buildTask(input, maxOrder + 1);
          set((s) => ({ tasks: [...s.tasks, task] }));
          return task;
        },

        updateTask: (id, patch) => patchTask(id, () => patch),

        deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

        restoreTask: (task) =>
          set((s) => ({ tasks: [...s.tasks.filter((t) => t.id !== task.id), task] })),

        skipOccurrence: (id, date) =>
          patchTask(id, (t) => ({ skippedDates: [...new Set([...(t.skippedDates ?? []), date])] })),

        setStatus: (id, date, status) =>
          patchTask(id, (t) =>
            isRecurring(t)
              ? { occurrenceStatus: { ...(t.occurrenceStatus ?? {}), [date]: status } }
              : { status },
          ),

        toggleComplete: (id, date) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t) return;
          const current = isRecurring(t) ? t.occurrenceStatus?.[date] ?? "pending" : t.status;
          get().setStatus(id, date, current === "completed" ? "pending" : "completed");
        },

        moveTask: (id, date, startTime) =>
          patchTask(id, (t) => {
            const dur = t.startTime && t.endTime ? toMinutes(t.endTime) - toMinutes(t.startTime) : 30;
            let start = toMinutes(startTime);
            start = Math.max(0, Math.min(start, 24 * 60 - dur));
            // Recurring series keep their first date unless the series is moved earlier.
            const nextDate = isRecurring(t) ? (date < t.date ? date : t.date) : date;
            return { date: nextDate, startTime: fromMinutes(start), endTime: fromMinutes(start + dur) };
          }),

        resizeTask: (id, endTime) =>
          patchTask(id, (t) => {
            if (!t.startTime) return {};
            const end = Math.max(toMinutes(t.startTime) + 15, Math.min(toMinutes(endTime), 24 * 60));
            return { endTime: fromMinutes(end) };
          }),

        scheduleTask: (id, date, startTime, minutes) =>
          patchTask(id, (t) => {
            const prev = t.startTime && t.endTime ? toMinutes(t.endTime) - toMinutes(t.startTime) : 0;
            const dur = minutes ?? (prev || 30);
            const start = Math.max(0, Math.min(toMinutes(startTime), 24 * 60 - dur));
            return { date, startTime: fromMinutes(start), endTime: fromMinutes(start + dur) };
          }),

        unscheduleTask: (id) => patchTask(id, () => ({ startTime: undefined, endTime: undefined })),

        reorderInbox: (orderedIds) =>
          set((s) => ({
            tasks: s.tasks.map((t) => {
              const i = orderedIds.indexOf(t.id);
              return i === -1 ? t : { ...t, order: i };
            }),
          })),

        duplicateTask: (id, date) => {
          const t = get().tasks.find((x) => x.id === id);
          if (!t) return undefined;
          return get().addTask({
            ...t,
            title: `${t.title} (copy)`,
            date: date ?? t.date,
            status: "pending",
            occurrenceStatus: undefined,
            skippedDates: undefined,
          });
        },

        addCategory: (name, color) => {
          const cats = get().categories;
          const cat: Category = {
            id: createId(),
            name: name.trim() || "Untitled",
            color: color ?? CATEGORY_COLORS[cats.length % CATEGORY_COLORS.length],
          };
          set({ categories: [...cats, cat] });
          return cat;
        },

        updateCategory: (id, patch) =>
          set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),

        deleteCategory: (id) =>
          set((s) => {
            const remaining = s.categories.filter((c) => c.id !== id);
            if (!remaining.length) return s;
            const fallback = remaining[0].id;
            return {
              categories: remaining,
              tasks: s.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: fallback } : t)),
            };
          }),

        exportData: () => ({
          app: "dayflow",
          version: 1,
          exportedAt: now(),
          tasks: get().tasks,
          categories: get().categories,
        }),

        importData: (data) => {
          if (!data || typeof data !== "object") return { ok: false, error: "Not a valid backup file." };
          const d = data as Partial<ExportFile>;
          if (!Array.isArray(d.tasks) || !d.tasks.every(isTask))
            return { ok: false, error: "Backup has no valid tasks." };
          const categories =
            Array.isArray(d.categories) && d.categories.length ? d.categories : DEFAULT_CATEGORIES;
          set({ tasks: d.tasks, categories, seeded: true });
          return { ok: true, count: d.tasks.length };
        },

        seedDemo: (today) => {
          if (get().seeded) return;
          const add = get().addTask;
          add({ title: "Morning workout", date: today, startTime: "07:00", endTime: "07:45", categoryId: "health", priority: "medium", recurrence: { type: "daily" }, reminderMinutesBefore: 10 });
          add({ title: "Plan the day", date: today, startTime: "08:30", endTime: "08:45", categoryId: "personal", priority: "low", recurrence: { type: "weekdays" } });
          add({ title: "Deep work: product roadmap", date: today, startTime: "09:00", endTime: "11:00", categoryId: "focus", priority: "high", reminderMinutesBefore: 5 });
          add({ title: "Team sync", date: today, startTime: "11:30", endTime: "12:00", categoryId: "work", priority: "medium", reminderMinutesBefore: 5 });
          add({ title: "Review pull requests", date: today, startTime: "14:00", endTime: "15:00", categoryId: "work", priority: "medium" });
          add({ title: "Call the bank", date: today, categoryId: "personal", priority: "high", notes: "Ask about the card renewal." });
          add({ title: "Read 20 pages", date: today, categoryId: "personal", priority: "low" });
          add({ title: "Prepare weekly report", date: addDays(today, 1), startTime: "10:00", endTime: "11:00", categoryId: "work", priority: "high" });
          set({ seeded: true });
        },

        clearAll: () => set({ tasks: [], categories: DEFAULT_CATEGORIES, seeded: true }),
      };
    },
    {
      name: "dayflow:tasks",
      version: 1,
      storage: appStorage,
      skipHydration: true,
      partialize: (s) => ({ tasks: s.tasks, categories: s.categories, seeded: s.seeded }),
    },
  ),
);

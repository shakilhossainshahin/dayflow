import type { Priority, TaskStatus } from "@/types/db";

/** A task as the day planner draws it. */
export interface PlanItem {
  key: string;
  id: string;
  title: string;
  notes?: string | null;
  startTime?: string; // local HH:mm
  endTime?: string;
  color: string;
  label: string;
  priority: Priority;
  status: TaskStatus;
  done: boolean;
  personal: boolean;
  dueAt: string | null;
  overdue: boolean;
  recurring: boolean;
}

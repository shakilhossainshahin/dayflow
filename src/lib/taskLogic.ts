import type { Task, TaskStatus } from "@/types/db";

export const OPEN_STATUSES: TaskStatus[] = ["todo", "in_progress", "changes_requested"];

export const isOpen = (t: Task) => OPEN_STATUSES.includes(t.status);
export const isDone = (t: Task) => t.status === "approved";
export const isOverdue = (t: Task, now: number) => isOpen(t) && !!t.due_at && Date.parse(t.due_at) < now;

export const STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: "To do", color: "#8E8E93" },
  in_progress: { label: "In progress", color: "#0A84FF" },
  submitted: { label: "Awaiting review", color: "#FF9F0A" },
  approved: { label: "Done", color: "#30D158" },
  changes_requested: { label: "Changes requested", color: "#FF375F" },
};

/** Tasks the current user is responsible for (assigned or personal). */
export const isMine = (t: Task, uid: string) =>
  !t.is_template && (t.is_personal ? t.created_by === uid : t.assignee_id === uid);

/** Unclaimed tasks offered to the user's role. */
export const isAvailableTo = (t: Task, roleId: string | null) =>
  !t.is_template && !t.is_personal && !t.assignee_id && !!roleId && t.role_id === roleId && isOpen(t);

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const AVATAR_COLORS = ["#0A84FF", "#30D158", "#FF9F0A", "#BF5AF2", "#FF375F", "#64D2FF", "#5E5CE6", "#FF453A"];
export const avatarColor = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

export const ROLE_COLORS = ["#0A84FF", "#30D158", "#FF9F0A", "#BF5AF2", "#FF375F", "#64D2FF", "#5E5CE6", "#FFD60A", "#FF453A", "#8E8E93"];

export type Access = "admin" | "manager" | "member";
export type TaskStatus = "todo" | "in_progress" | "submitted" | "approved" | "changes_requested";
export type Priority = "high" | "medium" | "low";
export type Recurrence = "none" | "daily" | "weekdays";
export type ReviewStatus = "pending" | "approved" | "changes_requested";
export type ExtensionStatus = "pending" | "approved" | "rejected";

export interface Profile { id: string; full_name: string; email: string | null }

export interface Organization {
  id: string;
  name: string;
  timezone: string;
  work_days: number[];
  app_url: string;
  created_by: string | null;
}

export interface Role { id: string; org_id: string; name: string; color: string; description: string | null }

export interface Member {
  org_id: string;
  user_id: string;
  access: Access;
  role_id: string | null;
  active: boolean;
  joined_at: string;
}

export interface Invite {
  id: string;
  org_id: string;
  code: string;
  role_id: string | null;
  access: Access;
  email: string | null;
  max_uses: number | null;
  uses: number;
  expires_at: string | null;
  revoked: boolean;
  created_at: string;
}

export interface Task {
  id: string;
  org_id: string;
  title: string;
  description: string | null;
  role_id: string | null;
  assignee_id: string | null;
  created_by: string | null;
  is_personal: boolean;
  priority: Priority;
  status: TaskStatus;
  due_at: string | null;
  planned_start: string | null;
  planned_end: string | null;
  requires_review: boolean;
  reminder_minutes: number;
  is_template: boolean;
  recurrence: Recurrence;
  recurrence_until: string | null;
  due_time: string | null;
  plan_start_time: string | null;
  plan_end_time: string | null;
  parent_id: string | null;
  instance_date: string | null;
  started_at: string | null;
  submitted_at: string | null;
  completed_at: string | null;
  was_late: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SubmissionFile { path: string; name: string; size: number; type: string }

export interface Submission {
  id: string;
  task_id: string;
  org_id: string;
  user_id: string;
  note: string | null;
  links: string[];
  files: SubmissionFile[];
  is_late: boolean;
  late_by_minutes: number | null;
  late_reason_category: string | null;
  late_reason: string | null;
  review_status: ReviewStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ExtensionRequest {
  id: string;
  task_id: string;
  org_id: string;
  user_id: string;
  current_due_at: string | null;
  requested_due_at: string;
  reason: string;
  status: ExtensionStatus;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface TaskEvent {
  id: number;
  org_id: string;
  task_id: string | null;
  actor_id: string | null;
  type: string;
  data: Record<string, unknown>;
  created_at: string;
}

export interface AppNotification {
  id: string;
  org_id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  task_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Webhook {
  id: string;
  org_id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  last_called_at: string | null;
  created_at: string;
}

export const LATE_REASONS: { value: string; label: string }[] = [
  { value: "blocked", label: "Blocked by someone else" },
  { value: "unclear", label: "Requirements unclear or changed" },
  { value: "underestimated", label: "Took longer than estimated" },
  { value: "technical", label: "Technical problem" },
  { value: "workload", label: "Too much other work" },
  { value: "personal", label: "Personal / emergency" },
  { value: "other", label: "Other" },
];

export const lateReasonLabel = (v: string | null | undefined) =>
  LATE_REASONS.find((r) => r.value === v)?.label ?? v ?? "—";

export const WEBHOOK_EVENTS: { value: string; label: string }[] = [
  { value: "task.created", label: "Task created" },
  { value: "task.assigned", label: "Task assigned to a person" },
  { value: "task.available", label: "New task open to a role" },
  { value: "task.claimed", label: "Task taken by a member" },
  { value: "task.started", label: "Task started" },
  { value: "task.due_soon", label: "Deadline approaching" },
  { value: "task.overdue", label: "Task overdue" },
  { value: "task.submitted", label: "Task submitted" },
  { value: "task.approved", label: "Submission approved" },
  { value: "task.changes_requested", label: "Changes requested" },
  { value: "task.deadline_changed", label: "Deadline changed" },
  { value: "extension.requested", label: "More time requested" },
  { value: "extension.approved", label: "Extension approved" },
  { value: "extension.rejected", label: "Extension declined" },
  { value: "member.joined", label: "Member joined" },
];

export const ACCESS_LABEL: Record<Access, string> = { admin: "Admin", manager: "Manager", member: "Member" };

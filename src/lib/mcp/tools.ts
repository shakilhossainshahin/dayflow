/** Tool catalogue for the Dayflow MCP server. Every tool runs as the admin who owns the key. */
type Schema = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties?: boolean };
export type McpTool = { name: string; title: string; description: string; inputSchema: Schema; annotations?: Record<string, boolean> };

const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });
const bool = (description: string) => ({ type: "boolean", description });
const int = (description: string, min?: number, max?: number) => ({ type: "integer", description, ...(min !== undefined && { minimum: min }), ...(max !== undefined && { maximum: max }) });
const iso = (what: string) => str(`${what}. ISO 8601 with timezone offset, e.g. 2026-12-30T17:00:00+06:00`);
const obj = (properties: Record<string, unknown>, required: string[] = []): Schema => ({ type: "object", properties, required, additionalProperties: false });
const RO = { readOnlyHint: true, openWorldHint: false };
const RW = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

export const TOOLS: McpTool[] = [
  { name: "workspace_overview", title: "Workspace overview", annotations: RO,
    description: "Start here. Workspace name, timezone, work days, current time, roles with headcount, task counts by status, overdue count, submissions awaiting review and pending extension requests.",
    inputSchema: obj({}) },
  { name: "list_members", title: "List team members", annotations: RO,
    description: "Everyone in the workspace with name, email, access (admin/manager/member) and role.",
    inputSchema: obj({ include_removed: bool("Also include removed members") }) },
  { name: "list_tasks", title: "List / search tasks", annotations: RO,
    description: "Find team tasks. Open tasks by default (approved/done ones are hidden unless include_done or status is given). Sorted by deadline.",
    inputSchema: obj({
      status: { description: "One status or a list: todo, in_progress, submitted, approved, changes_requested", oneOf: [str("status"), { type: "array", items: { type: "string" } }] },
      role: str("Role name, e.g. Designer"),
      assignee: str("Member email or name; 'unassigned' for tasks nobody has taken"),
      overdue_only: bool("Only tasks past their deadline and not submitted"),
      due_after: iso("Deadline on/after"), due_before: iso("Deadline before"),
      search: str("Text in title or description"),
      include_done: bool("Include approved (finished) tasks"),
      repeating_templates: bool("List repeating-task templates instead of normal tasks"),
      limit: int("Max results (default 50)", 1, 200),
    }) },
  { name: "get_task", title: "Task details", annotations: RO,
    description: "Full detail of one task: description, submissions with late reasons, extension requests and the activity log.",
    inputSchema: obj({ task_id: str("Task id from list_tasks") }, ["task_id"]) },
  { name: "create_task", title: "Create / schedule a task", annotations: RW,
    description: "Assign a new task. Give a role (anyone in that role can take it, all are notified) and/or an assignee (that person is notified). For repeating work set repeat to daily or weekdays plus due_time. Confirm details with the user before creating.",
    inputSchema: obj({
      title: str("What needs to be done"), description: str("Details / acceptance criteria"),
      role: str("Role name"), assignee: str("Member email or exact name"),
      due_at: iso("Deadline (one-time tasks)"),
      planned_start: iso("Optional planned start"), planned_end: iso("Optional planned end"),
      priority: str("Priority", { enum: ["low", "medium", "high"] }),
      requires_review: bool("Submission needs admin/manager approval (default true)"),
      reminder_minutes: { type: "integer", enum: [0, 5, 10, 15, 30, 60, 120], description: "Reminder before deadline (default 30)" },
      repeat: str("Repeat", { enum: ["none", "daily", "weekdays"] }),
      due_time: str("For repeating tasks: daily deadline HH:MM in the workspace timezone (default 17:00)"),
      start_date: str("For repeating tasks: first day YYYY-MM-DD (default today)"),
      repeat_until: str("For repeating tasks: last day YYYY-MM-DD"),
    }, ["title"]) },
  { name: "update_task", title: "Update / reschedule a task", annotations: RW,
    description: "Change a task: reschedule (due_at), reassign (assignee, or 'unassigned'), move role, priority, title, description, planned time. Only the fields you pass are changed; the member is notified of reassignments and deadline changes.",
    inputSchema: obj({
      task_id: str("Task id"), title: str("New title"), description: str("New description"),
      due_at: iso("New deadline"), planned_start: iso("Planned start"), planned_end: iso("Planned end"),
      priority: str("Priority", { enum: ["low", "medium", "high"] }),
      role: str("Role name"), assignee: str("Member email/name, or 'unassigned'"),
      requires_review: bool("Needs review"),
      reminder_minutes: { type: "integer", enum: [0, 5, 10, 15, 30, 60, 120] },
      due_time: str("Repeating template only: HH:MM"), repeat_until: str("Repeating template only: YYYY-MM-DD"),
    }, ["task_id"]) },
  { name: "delete_task", title: "Delete a task", annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    description: "Permanently delete a task (and its submissions). Deleting a repeating template also deletes its future copies. Always confirm with the user first.",
    inputSchema: obj({ task_id: str("Task id") }, ["task_id"]) },
  { name: "list_pending", title: "Pending approvals", annotations: RO,
    description: "Submissions waiting for review (with late reasons) and extension (more time) requests waiting for a decision.",
    inputSchema: obj({}) },
  { name: "review_submission", title: "Approve or request changes", annotations: RW,
    description: "Approve a submitted task, or send it back with changes requested (a note of at least 3 characters is then required, optionally with a new deadline).",
    inputSchema: obj({ submission_id: str("Submission id (or give task_id)"), task_id: str("Task id: reviews its latest pending submission"),
      approve: bool("true = approve, false = request changes"), note: str("Feedback for the member"), new_due_at: iso("New deadline when requesting changes") }, ["approve"]) },
  { name: "decide_extension", title: "Approve or reject more time", annotations: RW,
    description: "Decide an extension request. Approving moves the task deadline to the requested time.",
    inputSchema: obj({ request_id: str("Extension request id from list_pending"), approve: bool("true = approve"), note: str("Optional note") }, ["request_id", "approve"]) },
  { name: "team_report", title: "Team performance report", annotations: RO,
    description: "Per-role and per-person workload, overdue counts, completed and on-time numbers for a period, plus every late submission with the member's exact reason.",
    inputSchema: obj({ days: int("Period in days (default 30)", 1, 365) }) },
  { name: "create_invite", title: "Create invite link", annotations: RW,
    description: "Make an invite link to add people to the team with a role and access level. Share the link with them.",
    inputSchema: obj({ role: str("Role name for people who join"), access: str("Access", { enum: ["member", "manager", "admin"] }),
      max_uses: int("How many people can use it (default 10)", 1, 500), expires_in_days: int("Valid for days (default 14)", 1, 60) }) },
  { name: "update_member", title: "Change a member", annotations: RW,
    description: "Change a member's role or access (member/manager/admin), or remove/restore them (active=false/true). The last admin can't be demoted.",
    inputSchema: obj({ member: str("Email or name"), role: str("Role name, or 'none'"), access: str("Access", { enum: ["member", "manager", "admin"] }), active: bool("false removes, true restores") }, ["member"]) },
  { name: "create_role", title: "Create a role", annotations: RW,
    description: "Add a new role (team function), e.g. 'Video Editor'.",
    inputSchema: obj({ name: str("Role name"), color: str("Hex color, e.g. #FF9F0A"), description: str("What this role does") }, ["name"]) },
];

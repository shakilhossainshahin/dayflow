"use client";

import { CalendarClock, Clock, ExternalLink, FileText, Link2, Pencil, Repeat, Trash2, TriangleAlert, User, Users } from "lucide-react";
import { useEffect, useState } from "react";
import type { TaskEvent } from "@/types/db";
import { lateReasonLabel } from "@/types/db";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar, Button, DueBadge, RoleChip, StatusPill, inputCls } from "@/components/shared/bits";
import { PriorityFlag, PRIORITY_LABEL } from "@/components/shared/PriorityFlag";
import { formatDateTime, formatDuration, fromLocalInput, timeAgo } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { isOpen, isOverdue } from "@/lib/taskLogic";
import { useNow } from "@/hooks/useNow";
import { profileName, useData } from "@/store/data";
import { useMembership } from "@/store/session";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";

const EVENT_TEXT: Record<string, string> = {
  "task.created": "created the task", "task.available": "opened it to the role", "task.assigned": "assigned it",
  "task.claimed": "took the task", "task.started": "started working", "task.submitted": "submitted",
  "task.approved": "approved the submission", "task.changes_requested": "requested changes", "task.due_soon": "Deadline approaching",
  "task.overdue": "Deadline passed", "task.deadline_changed": "changed the deadline", "extension.requested": "asked for more time",
  "extension.approved": "approved more time", "extension.rejected": "declined more time",
};

export function TaskDetailSheet() {
  const id = useUI((s) => s.detailId);
  const task = useData((s) => s.tasks.find((t) => t.id === id));
  return (
    <Sheet open={!!id && !!task} onClose={() => useUI.getState().openDetail(null)} title="Task">
      {task && <Detail key={task.id} taskId={task.id} />}
    </Sheet>
  );
}

function Detail({ taskId }: { taskId: string }) {
  const d = useData();
  const task = d.tasks.find((t) => t.id === taskId)!;
  const m = useMembership();
  const uid = m?.user_id ?? "";
  const manager = m?.access === "admin" || m?.access === "manager";
  const ui = useUI();
  const now = useNow();
  const hour12 = useSettings((s) => s.hour12);
  const role = d.roles.find((r) => r.id === task.role_id);
  const subs = d.submissions.filter((s) => s.task_id === task.id);
  const exts = d.extensions.filter((e) => e.task_id === task.id);
  const [events, setEvents] = useState<TaskEvent[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const mine = task.is_personal ? task.created_by === uid : task.assignee_id === uid;
  const overdue = now ? isOverdue(task, now) : false;
  const pendingExt = exts.find((e) => e.status === "pending");

  useEffect(() => {
    if (task.is_personal) return;
    let live = true;
    d.fetchEvents(task.id).then((ev) => live && setEvents(ev)).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id, task.updated_at]);

  const run = (p: Promise<unknown>, ok: string) =>
    p.then(() => toast({ title: ok }, 2000)).catch((e) => toast({ title: "Couldn't do that", description: friendlyError(e), tone: "error" }));

  const openFile = async (path: string) => {
    const url = await d.fileUrl(path);
    if (url) window.open(url, "_blank", "noopener");
  };

  return (
    <div className="flex flex-col gap-4 px-5 pb-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={task.status} />
          {!task.is_personal && <RoleChip role={role} />}
          {task.is_personal && <span className="inline-flex items-center gap-1 text-[12px] text-muted"><User size={12} /> Personal</span>}
          {task.parent_id && <span className="inline-flex items-center gap-1 text-[12px] text-muted"><Repeat size={12} /> Repeating</span>}
          <span className="inline-flex items-center gap-1 text-[12px] text-muted"><PriorityFlag priority={task.priority} />{PRIORITY_LABEL[task.priority]}</span>
        </div>
        <h2 className="mt-2 text-[21px] font-bold leading-tight tracking-tight">{task.title}</h2>
        {task.description && <p className="mt-1.5 whitespace-pre-wrap text-[14px] text-muted">{task.description}</p>}
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 rounded-2xl bg-black/[0.035] p-3.5 text-[13px] dark:bg-white/[0.05]">
        {!task.is_personal && (<>
          <dt className="flex items-center gap-1.5 text-muted"><Users size={13} /> Assignee</dt>
          <dd className="flex items-center gap-2">
            {task.assignee_id ? (<><Avatar id={task.assignee_id} name={profileName(d.profiles, task.assignee_id)} size={20} />{profileName(d.profiles, task.assignee_id)}</>)
              : <span className="text-muted">Open to {role?.name ?? "the team"}</span>}
          </dd>
        </>)}
        <dt className="flex items-center gap-1.5 text-muted"><Clock size={13} /> Deadline</dt>
        <dd>{task.due_at ? <span className="flex flex-col">{formatDateTime(task.due_at, hour12)}<DueBadge due={task.due_at} done={!isOpen(task)} small /></span> : <span className="text-muted">None</span>}</dd>
        {task.planned_start && (<>
          <dt className="flex items-center gap-1.5 text-muted"><CalendarClock size={13} /> Planned</dt>
          <dd>{formatDateTime(task.planned_start, hour12)} – {task.planned_end ? new Date(task.planned_end).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12 }) : ""}</dd>
        </>)}
        {!task.is_personal && task.created_by && (<>
          <dt className="text-muted">Created by</dt>
          <dd>{profileName(d.profiles, task.created_by)} · {timeAgo(task.created_at, now)}</dd>
        </>)}
      </dl>

      {overdue && mine && !task.is_personal && (
        <p className="flex items-start gap-2 rounded-2xl bg-ios-red/10 px-3 py-2.5 text-[13px] font-medium text-ios-red">
          <TriangleAlert size={15} className="mt-0.5 shrink-0" /> This task is overdue. When you submit, you&apos;ll need to give the exact reason for the delay.
        </p>
      )}
      {pendingExt && (
        <p className="rounded-2xl bg-ios-orange/10 px-3 py-2.5 text-[13px] text-ios-orange">
          More time requested until {formatDateTime(pendingExt.requested_due_at, hour12)}: “{pendingExt.reason}”
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!task.is_personal && !task.assignee_id && isOpen(task) && (task.role_id === m?.role_id || manager) && (
          <Button onClick={() => void run(d.claim(task.id), "Task is yours")}>Take this task</Button>
        )}
        {mine && !task.is_personal && (task.status === "todo" || task.status === "changes_requested") && !overdue && (
          <Button variant="secondary" onClick={() => void run(d.start(task.id), "Started")}>{task.status === "todo" ? "Start" : "Start rework"}</Button>
        )}
        {mine && isOpen(task) && !task.is_personal && (
          <Button variant={overdue ? "danger" : "primary"} onClick={() => ui.openSubmit(task.id)}>Submit</Button>
        )}
        {mine && task.is_personal && (
          <Button onClick={() => void run(d.completePersonal(task.id, isOpen(task)), isOpen(task) ? "Done" : "Reopened")}>{isOpen(task) ? "Mark done" : "Reopen"}</Button>
        )}
        {mine && isOpen(task) && !task.is_personal && task.due_at && !pendingExt && (
          <Button variant="secondary" onClick={() => ui.openExtension(task.id)}>Ask for more time</Button>
        )}
        {((manager && !task.is_personal) || (task.is_personal && mine)) && (
          <Button variant="ghost" onClick={() => ui.openForm({ taskId: task.id, personal: task.is_personal })}><Pencil size={14} /> Edit</Button>
        )}
        {((manager && !task.is_personal) || (task.is_personal && mine)) && (
          confirmDelete
            ? <Button variant="danger" onClick={() => void d.deleteTask(task.id).then(() => ui.openDetail(null)).catch((e) => toast({ title: "Couldn't delete", description: friendlyError(e), tone: "error" }))}>Delete for good</Button>
            : <Button variant="ghost" onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Delete</Button>
        )}
      </div>

      {subs.length > 0 && (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted">Submissions</h3>
          <div className="flex flex-col gap-2">
            {subs.map((s) => (
              <div key={s.id} className="rounded-2xl border p-3 hairline">
                <div className="flex items-center gap-2 text-[12.5px]">
                  <Avatar id={s.user_id} name={profileName(d.profiles, s.user_id)} size={20} />
                  <span className="font-semibold">{profileName(d.profiles, s.user_id)}</span>
                  <span className="text-muted">{formatDateTime(s.created_at, hour12)}</span>
                  <span className="ml-auto font-semibold" style={{ color: s.review_status === "approved" ? "#30D158" : s.review_status === "pending" ? "#FF9F0A" : "#FF375F" }}>
                    {s.review_status === "pending" ? "Awaiting review" : s.review_status === "approved" ? "Approved" : "Changes requested"}
                  </span>
                </div>
                {s.is_late && (
                  <p className="mt-2 rounded-xl bg-ios-red/[0.07] px-2.5 py-1.5 text-[12.5px]">
                    <b className="text-ios-red">Late by {formatDuration(s.late_by_minutes ?? 0)}</b> · {lateReasonLabel(s.late_reason_category)}
                    <span className="block text-[var(--fg)]">“{s.late_reason}”</span>
                  </p>
                )}
                {s.note && <p className="mt-2 whitespace-pre-wrap text-[13px]">{s.note}</p>}
                {(s.links.length > 0 || s.files.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.links.map((l) => (
                      <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-ios-blue/10 px-2.5 py-1 text-[12px] font-medium text-ios-blue">
                        <Link2 size={12} />{l.replace(/^https?:\/\//, "").slice(0, 40)}<ExternalLink size={11} />
                      </a>
                    ))}
                    {s.files.map((f) => (
                      <button key={f.path} type="button" onClick={() => void openFile(f.path)} className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[12px] font-medium dark:bg-white/10">
                        <FileText size={12} />{f.name}
                      </button>
                    ))}
                  </div>
                )}
                {s.review_note && <p className="mt-2 text-[12.5px] text-muted">Reviewer: “{s.review_note}”</p>}
                {manager && s.review_status === "pending" && <ReviewControls submissionId={s.id} />}
              </div>
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section>
          <h3 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted">Activity</h3>
          <ol className="relative ml-2 border-l pl-4 hairline">
            {events.map((e) => (
              <li key={e.id} className="relative pb-2.5 text-[12.5px]">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg)] bg-ios-blue" />
                <span className="font-medium">{e.actor_id ? profileName(d.profiles, e.actor_id) + " " : ""}</span>
                <span className="text-muted">{EVENT_TEXT[e.type] ?? e.type}</span>
                <span className="ml-1.5 text-[11px] text-muted">{timeAgo(e.created_at, now)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export function ReviewControls({ submissionId }: { submissionId: string }) {
  const review = useData((s) => s.review);
  const [mode, setMode] = useState<"idle" | "changes">("idle");
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (approve: boolean) => {
    setBusy(true);
    try {
      await review(submissionId, approve, note, due ? fromLocalInput(due) : null);
      toast({ title: approve ? "Approved" : "Sent back for changes" }, 2000);
    } catch (e) {
      toast({ title: "Couldn't review", description: friendlyError(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  if (mode === "changes")
    return (
      <div className="mt-3 flex flex-col gap-2">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls} placeholder="What needs to change?" autoFocus />
        <label className="flex items-center gap-2 text-[12px] text-muted">New deadline (optional)
          <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls + " w-auto py-1.5"} />
        </label>
        <div className="flex gap-2">
          <Button size="sm" variant="danger" disabled={busy || note.trim().length < 3} onClick={() => void go(false)}>Send back</Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("idle")}>Cancel</Button>
        </div>
      </div>
    );
  return (
    <div className="mt-3 flex gap-2">
      <Button size="sm" disabled={busy} onClick={() => void go(true)}>Approve</Button>
      <Button size="sm" variant="secondary" onClick={() => setMode("changes")}>Request changes</Button>
    </div>
  );
}

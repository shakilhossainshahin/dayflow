"use client";

import { useMemo, useState } from "react";
import type { Priority, Recurrence, Task } from "@/types/db";
import { Sheet } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar, Button, Field, inputCls } from "@/components/shared/bits";
import { fromLocalInput, localDate, localTime, toLocalInput } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { todayISO } from "@/lib/time";
import { profileName, useData, type TaskInput } from "@/store/data";
import { useMembership } from "@/store/session";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

export function TaskFormSheet() {
  const form = useUI((s) => s.form);
  const close = useUI((s) => s.closeForm);
  const task = useData((s) => (form.taskId ? s.tasks.find((t) => t.id === form.taskId) : undefined));
  const m = useMembership();
  const manager = m?.access === "admin" || m?.access === "manager";
  const personal = form.personal ?? task?.is_personal ?? !manager;
  const title = task ? (task.is_template ? "Edit repeating task" : "Edit task") : personal ? "New personal task" : "New team task";
  return (
    <Sheet open={form.open} onClose={close} title={title}>
      {form.open && <Form key={`${form.taskId ?? "new"}-${personal}`} task={task} personal={personal} defaults={form.defaults} onDone={close} />}
    </Sheet>
  );
}

const chip = (active: boolean) =>
  cn("rounded-full px-3 py-1.5 text-[13px] font-medium transition", active ? "bg-ios-blue text-white" : "bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08]");

function Form({ task, personal, defaults, onDone }: { task?: Task; personal: boolean; defaults?: Partial<TaskInput>; onDone: () => void }) {
  const d = useData();
  const m = useMembership();
  const uid = m?.user_id ?? "";
  const activeMembers = d.members.filter((x) => x.active);
  const dv = { ...defaults, ...(task ?? {}) } as Partial<Task>;

  const [titleV, setTitle] = useState(dv.title ?? "");
  const [desc, setDesc] = useState(dv.description ?? "");
  const [roleId, setRoleId] = useState<string | null>(dv.role_id ?? (personal ? null : d.roles[0]?.id ?? null));
  const [assignee, setAssignee] = useState<string | null>(dv.assignee_id ?? null);
  const [due, setDue] = useState(toLocalInput(dv.due_at ?? null));
  const [priority, setPriority] = useState<Priority>(dv.priority ?? "medium");
  const [review, setReview] = useState(dv.requires_review ?? true);
  const [reminder, setReminder] = useState(dv.reminder_minutes ?? 30);
  const [recurrence, setRecurrence] = useState<Recurrence>(dv.is_template ? dv.recurrence ?? "daily" : "none");
  const [until, setUntil] = useState(dv.recurrence_until ?? "");
  const [dueTime, setDueTime] = useState(dv.due_time?.slice(0, 5) ?? "17:00");
  const [startDate, setStartDate] = useState(dv.instance_date ?? todayISO());
  const [pStart, setPStart] = useState(dv.planned_start ? localTime(dv.planned_start) : "");
  const [pEnd, setPEnd] = useState(dv.planned_end ? localTime(dv.planned_end) : "");
  const [pDate, setPDate] = useState(dv.planned_start ? localDate(dv.planned_start) : dv.due_at ? localDate(dv.due_at) : todayISO());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isTemplateEdit = !!task?.is_template;
  const canRepeat = !task || isTemplateEdit;

  const people = useMemo(
    () => activeMembers.filter((x) => !roleId || x.role_id === roleId || x.user_id === assignee),
    [activeMembers, roleId, assignee],
  );

  const save = async () => {
    setError(null);
    if (!titleV.trim()) return setError("Give the task a title.");
    if (!personal && !roleId && !assignee) return setError("Pick a role or a person.");
    setBusy(true);
    try {
      const repeating = recurrence !== "none";
      let input: TaskInput;
      if (personal) {
        const planned = pStart && pEnd;
        if (planned && pEnd <= pStart) throw new Error("End time must be after the start time.");
        input = {
          title: titleV.trim(), description: desc.trim() || null, priority, is_personal: true, assignee_id: uid, requires_review: false,
          planned_start: planned && !repeating ? fromLocalInput(`${pDate}T${pStart}`) : null,
          planned_end: planned && !repeating ? fromLocalInput(`${pDate}T${pEnd}`) : null,
          due_at: repeating ? null : planned ? null : fromLocalInput(`${pDate}T23:59`),
        };
        if (repeating) Object.assign(input, { is_template: true, recurrence, recurrence_until: until || null, instance_date: pDate, plan_start_time: planned ? pStart : null, plan_end_time: planned ? pEnd : null, due_time: planned ? null : "23:59" });
      } else {
        input = {
          title: titleV.trim(), description: desc.trim() || null, priority, role_id: roleId, assignee_id: assignee,
          requires_review: review, reminder_minutes: reminder,
          due_at: repeating ? null : fromLocalInput(due),
        };
        if (repeating) Object.assign(input, { is_template: true, recurrence, recurrence_until: until || null, due_time: dueTime || null, instance_date: startDate });
      }
      if (task) {
        const { is_personal: _p, ...patch } = input;
        void _p;
        await d.updateTask(task.id, patch);
        toast({ title: "Saved" }, 1800);
      } else {
        await d.createTask(input);
        toast({ title: repeating ? "Repeating task created" : personal ? "Added" : assignee ? `Assigned to ${profileName(d.profiles, assignee)}` : "Sent to the role", description: titleV.trim() });
      }
      onDone();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="flex flex-col gap-4 px-5 pb-5">
      <input autoFocus={!task} value={titleV} onChange={(e) => setTitle(e.target.value)} placeholder="What needs to be done?" aria-label="Title"
        className="w-full bg-transparent py-1 text-[21px] font-semibold tracking-tight outline-none placeholder:text-muted/60" />
      <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} className={inputCls} placeholder="Details, acceptance criteria, links…" aria-label="Description" />

      {!personal && (
        <>
          <Field label="Role">
            <div className="flex flex-wrap gap-1.5">
              {d.roles.map((r) => (
                <button key={r.id} type="button" onClick={() => { setRoleId(r.id); if (assignee && activeMembers.find((x) => x.user_id === assignee)?.role_id !== r.id) setAssignee(null); }}
                  className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition", roleId === r.id ? "text-white" : "bg-black/[0.05] dark:bg-white/[0.08]")}
                  style={roleId === r.id ? { background: r.color } : undefined}>
                  {roleId !== r.id && <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />}{r.name}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Assign to" hint={assignee ? undefined : "Anyone in the role can take it. They're all notified instantly."}>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setAssignee(null)} className={chip(!assignee)}>Anyone in role</button>
              {people.map((p) => (
                <button key={p.user_id} type="button" onClick={() => setAssignee(p.user_id)} className={cn(chip(assignee === p.user_id), "flex items-center gap-1.5 pl-1.5")}>
                  <Avatar id={p.user_id} name={profileName(d.profiles, p.user_id)} size={20} />{profileName(d.profiles, p.user_id)}
                </button>
              ))}
            </div>
          </Field>
        </>
      )}

      {canRepeat && (
        <Field label="Repeat">
          <Segmented value={recurrence} onChange={setRecurrence}
            options={[{ value: "none", label: "One time" }, { value: "daily", label: "Every day" }, { value: "weekdays", label: "Work days" }]} />
        </Field>
      )}

      {personal ? (
        <div className="grid grid-cols-3 gap-2">
          <Field label={recurrence === "none" ? "Date" : "Starts"}><input type="date" value={pDate} onChange={(e) => setPDate(e.target.value)} className={inputCls} /></Field>
          <Field label="From (optional)"><input type="time" value={pStart} onChange={(e) => setPStart(e.target.value)} className={inputCls} /></Field>
          <Field label="To"><input type="time" value={pEnd} onChange={(e) => setPEnd(e.target.value)} className={inputCls} /></Field>
        </div>
      ) : recurrence === "none" ? (
        <Field label="Deadline"><input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} /></Field>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Due each day at"><input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className={inputCls} /></Field>
          <Field label="Starting"><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} /></Field>
        </div>
      )}
      {recurrence !== "none" && (
        <Field label="Repeat until (optional)"><input type="date" value={until} min={startDate} onChange={(e) => setUntil(e.target.value)} className={inputCls} /></Field>
      )}

      <Field label="Priority">
        <Segmented value={priority} onChange={setPriority} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} />
      </Field>

      {!personal && (
        <>
          <Field label="Remind before deadline">
            <div className="flex flex-wrap gap-1.5">
              {[0, 15, 30, 60, 120].map((v) => (
                <button key={v} type="button" onClick={() => setReminder(v)} className={chip(reminder === v)}>{v === 0 ? "Off" : v < 60 ? `${v} min` : `${v / 60} h`}</button>
              ))}
            </div>
          </Field>
          <label className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-3.5 py-3 dark:bg-white/[0.05]">
            <span>
              <span className="block text-[14px] font-medium">Needs my review</span>
              <span className="block text-[12px] text-muted">Submissions wait for approval before counting as done.</span>
            </span>
            <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} className="h-5 w-5 accent-[var(--color-ios-blue)]" />
          </label>
        </>
      )}

      {error && <p role="alert" className="rounded-xl bg-ios-red/10 px-3 py-2 text-[12.5px] font-medium text-ios-red">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : task ? "Save" : personal ? "Add" : "Create & notify"}</Button>
      </div>
    </form>
  );
}

"use client";

import { Plus, Repeat, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { Task } from "@/types/db";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar, DueBadge, RoleChip } from "@/components/shared/bits";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { isOverdue } from "@/lib/taskLogic";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { profileName, useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

const COLUMNS: { id: string; label: string; match: (t: Task) => boolean; color: string }[] = [
  { id: "todo", label: "To do", match: (t) => t.status === "todo" || t.status === "changes_requested", color: "#8E8E93" },
  { id: "doing", label: "In progress", match: (t) => t.status === "in_progress", color: "#0A84FF" },
  { id: "review", label: "Awaiting review", match: (t) => t.status === "submitted", color: "#FF9F0A" },
  { id: "done", label: "Done", match: (t) => t.status === "approved", color: "#30D158" },
];

export function BoardView() {
  const d = useData();
  const ui = useUI();
  const now = useNow();
  const [tab, setTab] = useState<"tasks" | "repeating">("tasks");
  const [role, setRole] = useState("");
  const [person, setPerson] = useState("");
  const [q, setQ] = useState("");
  const [col, setCol] = useState("todo");
  const isDesktop = useMediaQuery("(min-width: 1024px)", true);
  const roleMap = useMemo(() => new Map(d.roles.map((r) => [r.id, r])), [d.roles]);

  const filtered = useMemo(() => d.tasks.filter((t) =>
    !t.is_personal && (tab === "repeating" ? t.is_template : !t.is_template) &&
    (!role || t.role_id === role) && (!person || (person === "open" ? !t.assignee_id : t.assignee_id === person)) &&
    (!q || t.title.toLowerCase().includes(q.toLowerCase())),
  ), [d.tasks, tab, role, person, q]);

  const Card = ({ t }: { t: Task }) => (
    <button type="button" onClick={() => ui.openDetail(t.id)}
      className={cn("card relative flex w-full flex-col gap-1.5 overflow-hidden rounded-[20px] p-3.5 pl-4 text-left transition active:scale-[0.99] hover:-translate-y-px hover:shadow-lg", now && isOverdue(t, now) && "ring-1 ring-ios-red/50")}>
      <span aria-hidden className="absolute inset-y-3 left-0 w-1 rounded-r-full" style={{ background: (t.role_id && roleMap.get(t.role_id)?.color) || "#8E8E93" }} />
      <span className="flex items-start gap-1.5">
        <span className="min-w-0 flex-1 text-[14.5px] font-semibold leading-snug">{t.title}</span>
        <PriorityFlag priority={t.priority} />
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        <RoleChip role={t.role_id ? roleMap.get(t.role_id) : null} small />
        {t.status === "changes_requested" && <span className="text-[10.5px] font-semibold text-ios-pink" style={{ color: "#FF375F" }}>Changes requested</span>}
      </span>
      <span className="flex items-center justify-between gap-2">
        {tab === "repeating"
          ? <span className="inline-flex items-center gap-1 text-[11px] text-muted"><Repeat size={11} />{t.recurrence === "daily" ? "Every day" : "Work days"}{t.due_time ? ` · due ${t.due_time.slice(0, 5)}` : ""}</span>
          : <DueBadge due={t.due_at} done={t.status === "approved" || t.status === "submitted"} small />}
        {t.assignee_id ? <Avatar id={t.assignee_id} name={profileName(d.profiles, t.assignee_id)} size={22} /> : <span className="text-[10.5px] text-muted">Open</span>}
      </span>
    </button>
  );

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="flex items-center gap-2">
          <Segmented value={tab} onChange={setTab} options={[{ value: "tasks", label: "Tasks" }, { value: "repeating", label: "Repeating" }]} />
          <label className="glass flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 py-2 lg:w-56 lg:flex-none">
            <Search size={15} className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="w-full bg-transparent text-[14px] outline-none" aria-label="Search tasks" />
          </label>
        </div>
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <select value={role} onChange={(e) => setRole(e.target.value)} className="glass h-9 shrink-0 appearance-none rounded-full px-3.5 text-[13px] font-medium outline-none" aria-label="Filter by role">
            <option value="">All roles ▾</option>
            {d.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select value={person} onChange={(e) => setPerson(e.target.value)} className="glass h-9 shrink-0 appearance-none rounded-full px-3.5 text-[13px] font-medium outline-none" aria-label="Filter by person">
            <option value="">Everyone ▾</option>
            <option value="open">Not taken</option>
            {d.members.filter((m) => m.active).map((m) => <option key={m.user_id} value={m.user_id}>{profileName(d.profiles, m.user_id)}</option>)}
          </select>
          <button type="button" onClick={() => ui.openForm({ personal: false })} className="btn-grad hidden items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold lg:flex"><Plus size={15} /> New task</button>
        </div>
      </div>
      {tab === "repeating" ? (
        <div className="pb-nav grid min-h-0 flex-1 auto-rows-min gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => <Card key={t.id} t={t} />)}
          {!filtered.length && <p className="glass rounded-2xl p-6 text-center text-[13px] text-muted">No repeating tasks. Create one and pick “Every day” or “Work days”.</p>}
        </div>
      ) : !isDesktop ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {COLUMNS.map((c) => {
              const n = filtered.filter(c.match).length;
              const on = col === c.id;
              return (
                <button key={c.id} type="button" onClick={() => setCol(c.id)}
                  className={cn("flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition", on ? "text-white shadow-lg" : "glass")}
                  style={on ? { background: c.color, boxShadow: `0 8px 20px -6px ${c.color}` } : undefined}>
                  {!on && <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />}{c.label}
                  <span className={cn("rounded-full px-1.5 text-[11.5px] tabular", on ? "bg-white/25" : "bg-black/5 text-muted dark:bg-white/10")}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="pb-nav flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto">
            {(() => {
              const c = COLUMNS.find((x) => x.id === col)!;
              const items = filtered.filter(c.match).sort((a, b) => (a.due_at ?? "9").localeCompare(b.due_at ?? "9"));
              return items.length ? items.slice(0, 200).map((t) => <Card key={t.id} t={t} />)
                : <p className="card rounded-[22px] py-10 text-center text-[13px] text-muted">Nothing in “{c.label}”.</p>;
            })()}
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-4 gap-3">
          {COLUMNS.map((c) => {
            const items = filtered.filter(c.match).sort((a, b) => (a.due_at ?? "9").localeCompare(b.due_at ?? "9"));
            return (
              <section key={c.id} className="glass flex min-h-0 flex-col rounded-[22px] p-2.5">
                <h3 className="flex items-center gap-2 px-1.5 pb-2 text-[13px] font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.label}
                  <span className="text-muted">{items.length}</span>
                </h3>
                <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
                  {items.slice(0, 200).map((t) => <Card key={t.id} t={t} />)}
                  {!items.length && <p className="py-6 text-center text-[12px] text-muted">Empty</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

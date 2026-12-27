"use client";

import { AnimatePresence } from "framer-motion";
import { CheckCircle2, Inbox, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import type { Task } from "@/types/db";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState } from "@/components/shared/bits";
import { QuickAdd } from "@/components/shared/QuickAdd";
import { friendlyError } from "@/lib/errors";
import { localDate } from "@/lib/datetime";
import { isAvailableTo, isDone, isMine, isOpen, isOverdue } from "@/lib/taskLogic";
import { todayISO } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { useMembership } from "@/store/session";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { TaskRow, type RowAction } from "./TaskRow";

type Tab = "active" | "available" | "submitted" | "done";

export function MyTasksView() {
  const tasks = useData((s) => s.tasks);
  const roles = useData((s) => s.roles);
  const claim = useData((s) => s.claim);
  const start = useData((s) => s.start);
  const m = useMembership();
  const uid = m?.user_id ?? "";
  const ui = useUI();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("active");
  const [q, setQ] = useState("");
  const roleMap = useMemo(() => new Map(roles.map((r) => [r.id, r])), [roles]);
  const today = now ? todayISO(new Date(now)) : "";

  const lists = useMemo(() => {
    const mine = tasks.filter((t) => isMine(t, uid));
    const match = (t: Task) => !q || t.title.toLowerCase().includes(q.toLowerCase());
    const byDue = (a: Task, b: Task) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999");
    return {
      active: mine.filter((t) => isOpen(t) && match(t)).sort(byDue),
      available: tasks.filter((t) => isAvailableTo(t, m?.role_id ?? null) && match(t)).sort(byDue),
      submitted: mine.filter((t) => t.status === "submitted" && match(t)),
      done: mine.filter((t) => isDone(t) && match(t)).sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")),
    };
  }, [tasks, uid, m?.role_id, q]);

  const run = (p: Promise<unknown>, ok: string) =>
    p.then(() => toast({ title: ok }, 2000)).catch((e) => toast({ title: "Couldn't do that", description: friendlyError(e), tone: "error" }));

  const actionFor = (t: Task): RowAction | null => {
    if (tab === "available") return { label: "Take it", onClick: () => void run(claim(t.id), "Task is yours") };
    if (t.is_personal) return null;
    if (t.status === "todo" || t.status === "changes_requested") {
      return now && isOverdue(t, now)
        ? { label: "Submit", onClick: () => ui.openSubmit(t.id), variant: "danger" }
        : { label: t.status === "todo" ? "Start" : "Rework", onClick: () => void run(start(t.id), "Started"), variant: "secondary" };
    }
    if (t.status === "in_progress") return { label: "Submit", onClick: () => ui.openSubmit(t.id) };
    return null;
  };

  const groups = useMemo(() => {
    if (tab !== "active") return [{ id: tab, label: "", items: lists[tab] }];
    const a = lists.active;
    return [
      { id: "overdue", label: "Overdue — reason required on submit", items: a.filter((t) => now && isOverdue(t, now)) },
      { id: "today", label: "Due today", items: a.filter((t) => t.due_at && !(now && isOverdue(t, now)) && localDate(t.due_at) === today) },
      { id: "later", label: "Upcoming", items: a.filter((t) => t.due_at && localDate(t.due_at) > today) },
      { id: "none", label: "No deadline", items: a.filter((t) => !t.due_at) },
    ].filter((g) => g.items.length);
  }, [tab, lists, now, today]);

  const count = (t: Tab) => lists[t].length;

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col gap-3 overflow-y-auto pb-28 lg:pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "active", label: `Active ${count("active") || ""}` },
            { value: "available", label: <span className="inline-flex items-center gap-1">{count("available") > 0 && <span className="h-1.5 w-1.5 rounded-full bg-ios-purple" />}Open {count("available") || ""}</span> },
            { value: "submitted", label: `In review ${count("submitted") || ""}` },
            { value: "done", label: "Done" },
          ]}
        />
        <label className="glass ml-auto flex min-w-[180px] flex-1 items-center gap-2 rounded-full px-3 py-1.5 sm:flex-none">
          <Search size={14} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" className="w-full bg-transparent text-[13px] outline-none" aria-label="Filter tasks" />
        </label>
      </div>
      {tab === "active" && <div className="glass rounded-[22px] p-2"><QuickAdd date={today} /></div>}
      {tab === "available" && lists.available.length > 0 && (
        <p className="px-1 text-[12.5px] text-muted">These tasks were given to your role. Take one and it becomes yours; your manager sees who took it.</p>
      )}
      {groups.every((g) => !g.items.length) ? (
        <div className="glass rounded-[22px]">
          {tab === "available" ? <EmptyState icon={<Sparkles size={32} strokeWidth={1.5} />} title="Nothing open right now" body="New tasks for your role show up here instantly." />
            : tab === "done" ? <EmptyState icon={<CheckCircle2 size={32} strokeWidth={1.5} />} title="Nothing finished yet" />
            : <EmptyState icon={<Inbox size={32} strokeWidth={1.5} />} title="You're all clear" body="Tasks assigned to you will appear here." />}
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.id} className="glass rounded-[22px] p-2">
            {g.label && <h3 className={`px-3 pb-1 pt-2 text-[12.5px] font-semibold ${g.id === "overdue" ? "text-ios-red" : "text-muted"}`}>{g.label} · {g.items.length}</h3>}
            <ul><AnimatePresence initial={false}>
              {g.items.map((t) => (
                <TaskRow key={t.id} task={t} role={t.role_id ? roleMap.get(t.role_id) : null} action={actionFor(t)} onOpen={() => ui.openDetail(t.id)} />
              ))}
            </AnimatePresence></ul>
          </section>
        ))
      )}
    </div>
  );
}

"use client";

import { AlarmClock, CalendarClock, Download, Inbox, ListTodo, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import type { Task } from "@/types/db";
import { lateReasonLabel } from "@/types/db";
import { Segmented } from "@/components/ui/Segmented";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Avatar, RoleChip } from "@/components/shared/bits";
import { formatDateTime, formatDuration, localDate } from "@/lib/datetime";
import { isDone, isOpen, isOverdue } from "@/lib/taskLogic";
import { todayISO } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { profileName, useData } from "@/store/data";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

function Kpi({ label, value, tone, sub, icon: Icon, i = 0, onClick }: {
  label: string; value: React.ReactNode; tone: string; sub?: string; icon: typeof ListTodo; i?: number; onClick?: () => void;
}) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="card rise flex flex-col gap-2 rounded-[22px] p-3.5 text-left transition active:scale-[0.98]" style={{ animationDelay: `${60 + i * 50}ms` }}>
      <span className="grid h-9 w-9 place-items-center rounded-[12px] text-white shadow-sm" style={{ background: tone }}><Icon size={18} /></span>
      <span>
        <span className="block text-[26px] font-extrabold leading-none tracking-tight tabular">{value}</span>
        <span className="mt-1 block text-[12.5px] font-medium text-muted">{label}</span>
        {sub && <span className="block text-[11px] text-muted">{sub}</span>}
      </span>
    </button>
  );
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function DashboardView() {
  const d = useData();
  const now = useNow();
  const hour12 = useSettings((s) => s.hour12);
  const openDetail = useUI((s) => s.openDetail);
  const [days, setDays] = useState<"7" | "30" | "90">("30");
  const since = now - Number(days) * 86400000;
  const today = now ? todayISO(new Date(now)) : "";

  const team = useMemo(() => d.tasks.filter((t) => !t.is_personal && !t.is_template), [d.tasks]);
  const inRange = (t: Task) => !!t.completed_at && Date.parse(t.completed_at) >= since;

  const kpi = useMemo(() => {
    const open = team.filter(isOpen);
    const overdue = open.filter((t) => isOverdue(t, now));
    const done = team.filter((t) => isDone(t) && inRange(t));
    const onTime = done.filter((t) => !t.was_late).length;
    return {
      open: open.length, overdue, review: team.filter((t) => t.status === "submitted").length,
      dueToday: open.filter((t) => t.due_at && localDate(t.due_at) === today).length,
      done: done.length, onTimeRate: pct(onTime, done.length),
      unassigned: open.filter((t) => !t.assignee_id).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team, now, since, today]);

  const byRole = useMemo(() => d.roles.map((r) => {
    const ts = team.filter((t) => t.role_id === r.id);
    const done = ts.filter((t) => isDone(t) && inRange(t));
    return {
      role: r, members: d.members.filter((m) => m.active && m.role_id === r.id).length,
      assigned: ts.filter((t) => Date.parse(t.created_at) >= since || isOpen(t)).length,
      open: ts.filter(isOpen).length, overdue: ts.filter((t) => isOverdue(t, now)).length,
      review: ts.filter((t) => t.status === "submitted").length, done: done.length,
      onTime: pct(done.filter((t) => !t.was_late).length, done.length),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [d.roles, d.members, team, now, since]);

  const byMember = useMemo(() => d.members.filter((m) => m.active).map((m) => {
    const ts = team.filter((t) => t.assignee_id === m.user_id);
    const done = ts.filter((t) => isDone(t) && inRange(t));
    const late = d.submissions.filter((s) => s.user_id === m.user_id && s.is_late && Date.parse(s.created_at) >= since).length;
    return {
      m, open: ts.filter(isOpen).length, overdue: ts.filter((t) => isOverdue(t, now)).length,
      done: done.length, onTime: pct(done.filter((t) => !t.was_late).length, done.length), late,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }).sort((a, b) => b.overdue - a.overdue || b.open - a.open), [d.members, team, d.submissions, now, since]);

  const lateLog = useMemo(() => d.submissions.filter((s) => s.is_late && Date.parse(s.created_at) >= since), [d.submissions, since]);
  const taskTitle = (id: string) => d.tasks.find((t) => t.id === id)?.title ?? "(task)";

  const exportCsv = () => {
    const rows = [["Submitted at", "Member", "Task", "Late by (min)", "Reason category", "Reason", "Review"]];
    lateLog.forEach((s) => rows.push([s.created_at, profileName(d.profiles, s.user_id), taskTitle(s.task_id), String(s.late_by_minutes ?? ""), lateReasonLabel(s.late_reason_category), s.late_reason ?? "", s.review_status]));
    kpi.overdue.forEach((t) => rows.push(["(not submitted)", profileName(d.profiles, t.assignee_id), t.title, String(Math.round((now - Date.parse(t.due_at!)) / 60000)), "Overdue — no submission yet", "", t.status]));
    const blob = new Blob([rows.map((r) => r.map(csvEscape).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `dayflow-accountability-${today}.csv`;
    a.click();
  };

  const setView = useUI((s) => s.setView);
  const totalActive = kpi.open + kpi.done;
  const progress = totalActive ? kpi.done / totalActive : 0;

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto pb-nav [&>*]:shrink-0">
      <div className="flex items-center gap-2">
        <Segmented value={days} onChange={setDays} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />
        <button type="button" onClick={exportCsv} aria-label="Download accountability CSV" className="glass ml-auto flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold"><Download size={15} /><span className="hidden sm:inline">Accountability CSV</span><span className="sm:hidden">CSV</span></button>
      </div>

      <section className="hero-grad rise relative overflow-hidden rounded-[28px] p-5">
        <div aria-hidden className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-white/75">Team pulse · {days} days</p>
            <p className="mt-1 text-[34px] font-extrabold leading-none tracking-tight tabular">{kpi.done}<span className="ml-1.5 text-[16px] font-semibold text-white/80">done</span></p>
            <p className="mt-1.5 text-[13px] text-white/85">{kpi.open} open{kpi.overdue.length ? ` · ${kpi.overdue.length} overdue` : " · nothing overdue"}</p>
          </div>
          <ProgressRing value={(kpi.onTimeRate ?? 0) / 100} size={96} stroke={9} color="#ffffff">
            <span className="text-center leading-none">
              <span className="block text-[22px] font-extrabold tabular">{kpi.onTimeRate === null ? "—" : `${kpi.onTimeRate}%`}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-white/75">on time</span>
            </span>
          </ProgressRing>
        </div>
        <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <p className="relative mt-1.5 text-[11.5px] text-white/75">{Math.round(progress * 100)}% of current work finished</p>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi i={0} icon={ListTodo} tone="linear-gradient(135deg,#0a84ff,#5e5ce6)" label="Open tasks" value={kpi.open} sub={`${kpi.unassigned} not taken yet`} onClick={() => setView("board")} />
        <Kpi i={1} icon={CalendarClock} tone="linear-gradient(135deg,#64d2ff,#0a84ff)" label="Due today" value={kpi.dueToday} onClick={() => setView("board")} />
        <Kpi i={2} icon={AlarmClock} tone={kpi.overdue.length ? "linear-gradient(135deg,#ff453a,#ff375f)" : "linear-gradient(135deg,#30d158,#34c759)"} label="Overdue now" value={kpi.overdue.length} />
        <Kpi i={3} icon={Inbox} tone="linear-gradient(135deg,#ff9f0a,#ff6b0a)" label="Awaiting review" value={kpi.review} onClick={() => setView("review")} />
      </div>

      {kpi.overdue.length > 0 && (
        <section className="card rise rounded-[24px] p-3" style={{ animationDelay: "250ms" }}>
          <h3 className="flex items-center gap-2 px-2 pb-1.5 text-[15px] font-bold text-ios-red"><TriangleAlert size={16} /> Overdue now</h3>
          <ul className="flex flex-col">
            {[...kpi.overdue].sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? "")).map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => openDetail(t.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left active:bg-black/5 dark:active:bg-white/10">
                  {t.assignee_id ? <Avatar id={t.assignee_id} name={profileName(d.profiles, t.assignee_id)} size={32} /> : <span className="grid h-8 w-8 place-items-center rounded-full border border-dashed text-[11px] text-muted hairline">?</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{t.title}</span>
                    <span className="block truncate text-[12px] text-muted">{t.assignee_id ? profileName(d.profiles, t.assignee_id) : "Nobody took it"}{t.role_id ? ` · ${d.roles.find((r) => r.id === t.role_id)?.name ?? ""}` : ""}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-ios-red/12 px-2.5 py-1 text-[12px] font-bold text-ios-red">{formatDuration((now - Date.parse(t.due_at!)) / 60000)} late</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="px-1 pb-2 text-[13px] font-bold uppercase tracking-[0.08em] text-muted">By role</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {byRole.map((r, i) => {
            const done = pct(r.done, r.done + r.open) ?? 0;
            return (
              <article key={r.role.id} className="card rise relative overflow-hidden rounded-[24px] p-4" style={{ animationDelay: `${300 + i * 60}ms` }}>
                <div aria-hidden className="absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-30 blur-2xl" style={{ background: r.role.color }} />
                <div className="relative flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full shadow" style={{ background: r.role.color }} />
                  <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{r.role.name}</span>
                  <span className="text-[12px] text-muted">{r.members} {r.members === 1 ? "person" : "people"}</span>
                </div>
                <div className="relative mt-3 flex items-end justify-between">
                  <span className="text-[30px] font-extrabold leading-none tracking-tight tabular">{done}%</span>
                  <span className="text-[12px] font-medium text-muted">{r.onTime === null ? "no finished tasks" : `${r.onTime}% on time`}</span>
                </div>
                <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
                  <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${done}%`, background: `linear-gradient(90deg, ${r.role.color}, color-mix(in srgb, ${r.role.color} 60%, white))` }} />
                </div>
                <div className="relative mt-3 grid grid-cols-4 gap-1 text-center">
                  {[["Open", r.open, ""], ["Overdue", r.overdue, r.overdue ? "text-ios-red" : ""], ["Review", r.review, r.review ? "text-ios-orange" : ""], [`Done`, r.done, "text-ios-green"]].map(([l, v, c]) => (
                    <span key={String(l)} className="rounded-xl bg-black/[0.035] py-1.5 dark:bg-white/[0.06]">
                      <span className={cn("block text-[16px] font-bold tabular", String(c))}>{v}</span>
                      <span className="block text-[10.5px] font-medium text-muted">{l}</span>
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
          {!byRole.length && <p className="card rounded-[22px] p-5 text-center text-[13px] text-muted">No roles yet. Add them in Team.</p>}
        </div>
      </section>

      <section className="card rise rounded-[24px] p-3" style={{ animationDelay: "380ms" }}>
        <h3 className="px-2 pb-1 text-[15px] font-bold">By person</h3>
        <ul className="flex flex-col">
          {byMember.map((r) => {
            const role = d.roles.find((x) => x.id === r.m.role_id);
            return (
              <li key={r.m.user_id} className="flex items-center gap-3 rounded-2xl px-2 py-2.5">
                <Avatar id={r.m.user_id} name={profileName(d.profiles, r.m.user_id)} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5"><span className="truncate text-[14px] font-semibold">{profileName(d.profiles, r.m.user_id)}</span>{role && <RoleChip role={role} small />}</p>
                  <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-[12px] text-muted">
                    <span>{r.open} open</span>
                    {r.overdue > 0 && <span className="font-semibold text-ios-red">{r.overdue} overdue</span>}
                    <span>{r.done} done</span>
                    {r.late > 0 && <span className="text-ios-orange">{r.late} late</span>}
                  </p>
                </div>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold tabular", r.onTime === null ? "bg-black/5 text-muted dark:bg-white/10" : r.onTime >= 80 ? "bg-ios-green/15 text-ios-green" : "bg-ios-orange/15 text-ios-orange")}>
                  {r.onTime === null ? "—" : `${r.onTime}%`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card rise rounded-[24px] p-3" style={{ animationDelay: "440ms" }}>
        <h3 className="px-2 pb-1 text-[15px] font-bold">Accountability log</h3>
        <p className="px-2 pb-2 text-[12px] text-muted">Every late submission with the exact reason the member gave.</p>
        {!lateLog.length && <p className="px-2 py-4 text-[13px] text-muted">No late submissions in this period.</p>}
        <ul className="flex flex-col divide-y hairline">
          {lateLog.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => openDetail(s.task_id)} className="flex w-full items-start gap-3 px-2 py-3 text-left">
                <Avatar id={s.user_id} name={profileName(d.profiles, s.user_id)} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px]"><b>{profileName(d.profiles, s.user_id)}</b> · {taskTitle(s.task_id)}</span>
                  <span className="block text-[12px] font-semibold text-ios-red">Late by {formatDuration(s.late_by_minutes ?? 0)} · {lateReasonLabel(s.late_reason_category)}</span>
                  <span className="mt-1 block rounded-xl bg-black/[0.035] px-2.5 py-1.5 text-[12.5px] dark:bg-white/[0.06]">“{s.late_reason}”</span>
                  <span className="mt-1 block text-[11px] text-muted">{formatDateTime(s.created_at, hour12)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

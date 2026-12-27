"use client";

import { Download, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import type { Task } from "@/types/db";
import { lateReasonLabel } from "@/types/db";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar, RoleChip } from "@/components/shared/bits";
import { formatDateTime, formatDuration, localDate } from "@/lib/datetime";
import { isDone, isOpen, isOverdue } from "@/lib/taskLogic";
import { todayISO } from "@/lib/time";
import { useNow } from "@/hooks/useNow";
import { profileName, useData } from "@/store/data";
import { useSettings } from "@/store/settings";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

function Kpi({ label, value, tone, sub }: { label: string; value: React.ReactNode; tone?: "red" | "orange" | "green"; sub?: string }) {
  const color = tone === "red" ? "text-ios-red" : tone === "orange" ? "text-ios-orange" : tone === "green" ? "text-ios-green" : "";
  return (
    <div className="glass rounded-[20px] px-4 py-3">
      <p className="text-[12px] font-medium text-muted">{label}</p>
      <p className={cn("text-[26px] font-bold tabular-nums tracking-tight", color)}>{value}</p>
      {sub && <p className="text-[11.5px] text-muted">{sub}</p>}
    </div>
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

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto pb-28 lg:pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={days} onChange={setDays} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />
        <button type="button" onClick={exportCsv} className="glass ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold"><Download size={14} /> Accountability CSV</button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Open tasks" value={kpi.open} sub={`${kpi.unassigned} not taken yet`} />
        <Kpi label="Due today" value={kpi.dueToday} />
        <Kpi label="Overdue now" value={kpi.overdue.length} tone={kpi.overdue.length ? "red" : undefined} />
        <Kpi label="Awaiting review" value={kpi.review} tone={kpi.review ? "orange" : undefined} />
        <Kpi label={`Done (${days}d)`} value={kpi.done} tone="green" />
        <Kpi label="On-time rate" value={kpi.onTimeRate === null ? "—" : `${kpi.onTimeRate}%`} tone={kpi.onTimeRate !== null && kpi.onTimeRate < 80 ? "orange" : "green"} />
      </div>

      <section className="glass overflow-x-auto rounded-[22px] p-3">
        <h3 className="px-2 pb-2 text-[15px] font-semibold">By role</h3>
        <table className="w-full min-w-[560px] text-[13px]">
          <thead className="text-left text-[11.5px] text-muted">
            <tr>{["Role", "People", "Open", "Overdue", "In review", `Done ${days}d`, "On time", ""].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {byRole.map((r) => (
              <tr key={r.role.id} className="border-t hairline">
                <td className="px-2 py-2"><RoleChip role={r.role} /></td>
                <td className="px-2 tabular-nums">{r.members}</td>
                <td className="px-2 tabular-nums">{r.open}</td>
                <td className={cn("px-2 tabular-nums", r.overdue && "font-semibold text-ios-red")}>{r.overdue}</td>
                <td className="px-2 tabular-nums">{r.review}</td>
                <td className="px-2 tabular-nums">{r.done}</td>
                <td className="px-2 tabular-nums">{r.onTime === null ? "—" : `${r.onTime}%`}</td>
                <td className="w-32 px-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${pct(r.done, r.done + r.open) ?? 0}%`, background: r.role.color }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="glass rounded-[22px] p-3">
          <h3 className="flex items-center gap-2 px-2 pb-2 text-[15px] font-semibold text-ios-red"><TriangleAlert size={16} /> Overdue now</h3>
          {!kpi.overdue.length && <p className="px-2 py-4 text-[13px] text-muted">Nothing overdue. 🎉</p>}
          <ul className="flex flex-col">
            {kpi.overdue.sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? "")).map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => openDetail(t.id)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-black/[0.035] dark:hover:bg-white/[0.05]">
                  {t.assignee_id ? <Avatar id={t.assignee_id} name={profileName(d.profiles, t.assignee_id)} /> : <span className="grid h-[26px] w-[26px] place-items-center rounded-full border border-dashed text-[10px] text-muted hairline">?</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold">{t.title}</span>
                    <span className="block text-[11.5px] text-muted">{t.assignee_id ? profileName(d.profiles, t.assignee_id) : "Nobody took it"} · {d.roles.find((r) => r.id === t.role_id)?.name ?? ""}</span>
                  </span>
                  <span className="text-[12px] font-semibold text-ios-red">{formatDuration((now - Date.parse(t.due_at!)) / 60000)} late</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="glass overflow-x-auto rounded-[22px] p-3">
          <h3 className="px-2 pb-2 text-[15px] font-semibold">By person</h3>
          <table className="w-full min-w-[420px] text-[13px]">
            <thead className="text-left text-[11.5px] text-muted"><tr>{["Person", "Open", "Overdue", "Done", "On time", "Late subs"].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {byMember.map((r) => (
                <tr key={r.m.user_id} className="border-t hairline">
                  <td className="px-2 py-2"><span className="flex items-center gap-2"><Avatar id={r.m.user_id} name={profileName(d.profiles, r.m.user_id)} size={22} /><span className="truncate">{profileName(d.profiles, r.m.user_id)}</span></span></td>
                  <td className="px-2 tabular-nums">{r.open}</td>
                  <td className={cn("px-2 tabular-nums", r.overdue && "font-semibold text-ios-red")}>{r.overdue}</td>
                  <td className="px-2 tabular-nums">{r.done}</td>
                  <td className="px-2 tabular-nums">{r.onTime === null ? "—" : `${r.onTime}%`}</td>
                  <td className={cn("px-2 tabular-nums", r.late && "text-ios-orange")}>{r.late}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="glass rounded-[22px] p-3">
        <h3 className="px-2 pb-1 text-[15px] font-semibold">Accountability log</h3>
        <p className="px-2 pb-2 text-[12px] text-muted">Every late submission with the exact reason the member gave.</p>
        {!lateLog.length && <p className="px-2 py-4 text-[13px] text-muted">No late submissions in this period.</p>}
        <ul className="flex flex-col divide-y hairline">
          {lateLog.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => openDetail(s.task_id)} className="flex w-full items-start gap-3 px-2 py-2.5 text-left">
                <Avatar id={s.user_id} name={profileName(d.profiles, s.user_id)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px]"><b>{profileName(d.profiles, s.user_id)}</b> · {taskTitle(s.task_id)}</span>
                  <span className="block text-[12px] text-ios-red">Late by {formatDuration(s.late_by_minutes ?? 0)} · {lateReasonLabel(s.late_reason_category)}</span>
                  <span className="block text-[12.5px]">“{s.late_reason}”</span>
                </span>
                <span className="shrink-0 text-[11.5px] text-muted">{formatDateTime(s.created_at, hour12)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

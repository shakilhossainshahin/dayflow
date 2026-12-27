"use client";

import { Command } from "cmdk";
import { BarChart3, CalendarDays, CheckCheck, KanbanSquare, ListTodo, LogOut, Monitor, Moon, Plus, Search, Settings, Sparkles, Sun, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { isoFromLocal } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { parseQuickAdd } from "@/lib/quick-add";
import { formatDateShort, formatTime } from "@/lib/time";
import { profileName, useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI, type View } from "@/store/ui";

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPaletteOpen);
  return <Sheet open={open} onClose={() => setOpen(false)} variant="top">{open && <Body />}</Sheet>;
}

const itemCls = "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] data-[selected=true]:bg-ios-blue data-[selected=true]:text-white [&[data-selected=true]_.sub]:text-white/75";
const groupCls = "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted";

function Body() {
  const [query, setQuery] = useState("");
  const ui = useUI();
  const d = useData();
  const m = useMembership();
  const signOut = useSession((s) => s.signOut);
  const hour12 = useSettings((s) => s.hour12);
  const setTheme = useSettings((s) => s.setTheme);
  const manager = m?.access === "admin" || m?.access === "manager";
  const people = useMemo(() => d.members.filter((x) => x.active).map((x) => ({ id: x.user_id, name: profileName(d.profiles, x.user_id) })), [d.members, d.profiles]);
  const parsed = query.trim() ? parseQuickAdd(query, ui.selectedDate, manager ? d.roles : [], manager ? people : []) : null;
  const team = manager && !!parsed && (!!parsed.categoryId || !!parsed.assigneeId);
  const run = (fn: () => void) => () => { fn(); ui.setPaletteOpen(false); };
  const go = (v: View) => run(() => ui.setView(v));

  const create = run(() => {
    if (!parsed?.title || !m) return;
    const due = parsed.startTime ? isoFromLocal(parsed.date, parsed.endTime ?? parsed.startTime) : isoFromLocal(parsed.date, team ? "17:00" : "23:59");
    const input = team
      ? { title: parsed.title, role_id: parsed.categoryId ?? (people.length ? d.members.find((x) => x.user_id === parsed.assigneeId)?.role_id ?? null : null), assignee_id: parsed.assigneeId ?? null, priority: parsed.priority ?? "medium", due_at: due }
      : { title: parsed.title, is_personal: true, assignee_id: m.user_id, requires_review: false, priority: parsed.priority ?? "medium",
          planned_start: parsed.startTime ? isoFromLocal(parsed.date, parsed.startTime) : null, planned_end: parsed.endTime ? isoFromLocal(parsed.date, parsed.endTime) : null,
          due_at: parsed.startTime ? null : isoFromLocal(parsed.date, "23:59") };
    d.createTask(input as never)
      .then(() => toast({ title: team ? "Task created & team notified" : `Added “${parsed.title}”`, description: `${formatDateShort(parsed.date)}${parsed.startTime ? " · " + formatTime(parsed.startTime, hour12) : ""}` }, 2500))
      .catch((e) => toast({ title: "Couldn't create", description: friendlyError(e), tone: "error" }));
  });

  const tasks = useMemo(() => d.tasks.filter((t) => !t.is_template).slice(0, 400), [d.tasks]);

  return (
    <Command label="Command palette" loop className="flex flex-col">
      <div className="flex items-center gap-3 border-b hairline px-4">
        <Search size={18} className="text-muted" />
        <Command.Input autoFocus value={query} onValueChange={setQuery}
          placeholder={manager ? "Search, or type “Banner design fri 3pm #design @rafi !high”" : "Search tasks, or type a personal task"}
          className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted/70" />
        <kbd className="rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] text-muted dark:bg-white/10">esc</kbd>
      </div>
      <Command.List className="max-h-[56vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-[13px] text-muted">No results.</Command.Empty>
        {parsed?.title && (
          <Command.Group heading="Create" className={groupCls}>
            <Command.Item forceMount value={`create ${query}`} onSelect={create} className={itemCls}>
              <Sparkles size={17} />
              <span className="min-w-0 flex-1 truncate">{team ? "Assign" : "Add personal"} <b>“{parsed.title}”</b></span>
              <span className="sub shrink-0 text-[12px] text-muted">
                {formatDateShort(parsed.date)}{parsed.startTime ? ` · ${formatTime(parsed.startTime, hour12)}` : ""}
                {parsed.categoryId ? ` · ${d.roles.find((r) => r.id === parsed.categoryId)?.name}` : ""}
                {parsed.assigneeId ? ` · ${profileName(d.profiles, parsed.assigneeId)}` : ""}
              </span>
            </Command.Item>
          </Command.Group>
        )}
        <Command.Group heading="Go to" className={groupCls}>
          <Command.Item value="today day planner" onSelect={go("today")} className={itemCls}><CalendarDays size={17} />Today</Command.Item>
          <Command.Item value="my tasks" onSelect={go("tasks")} className={itemCls}><ListTodo size={17} />My tasks</Command.Item>
          {manager && <>
            <Command.Item value="dashboard report stats" onSelect={go("dashboard")} className={itemCls}><BarChart3 size={17} />Dashboard</Command.Item>
            <Command.Item value="board all tasks" onSelect={go("board")} className={itemCls}><KanbanSquare size={17} />All tasks</Command.Item>
            <Command.Item value="review approve submissions" onSelect={go("review")} className={itemCls}><CheckCheck size={17} />Review</Command.Item>
          </>}
          <Command.Item value="team people roles invite" onSelect={go("team")} className={itemCls}><Users size={17} />Team</Command.Item>
        </Command.Group>
        <Command.Group heading="Actions" className={groupCls}>
          {manager && <Command.Item value="new team task assign" onSelect={() => ui.openForm({ personal: false, defaults: { title: query } })} className={itemCls}><Plus size={17} />New team task…</Command.Item>}
          <Command.Item value="new personal task" onSelect={() => ui.openForm({ personal: true, defaults: { title: query } })} className={itemCls}><Plus size={17} />New personal task…</Command.Item>
          <Command.Item value="theme light" onSelect={run(() => setTheme("light"))} className={itemCls}><Sun size={17} />Light appearance</Command.Item>
          <Command.Item value="theme dark" onSelect={run(() => setTheme("dark"))} className={itemCls}><Moon size={17} />Dark appearance</Command.Item>
          <Command.Item value="theme system auto" onSelect={run(() => setTheme("system"))} className={itemCls}><Monitor size={17} />Match system</Command.Item>
          <Command.Item value="settings agent webhook" onSelect={run(() => ui.setSettingsOpen(true))} className={itemCls}><Settings size={17} />Settings</Command.Item>
          <Command.Item value="sign out logout" onSelect={run(() => void signOut())} className={itemCls}><LogOut size={17} />Sign out</Command.Item>
        </Command.Group>
        {tasks.length > 0 && (
          <Command.Group heading="Tasks" className={groupCls}>
            {tasks.map((t) => (
              <Command.Item key={t.id} value={`${t.title} ${profileName(d.profiles, t.assignee_id)} ${t.id}`} onSelect={run(() => ui.openDetail(t.id))} className={itemCls}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.is_personal ? "#0A84FF" : d.roles.find((r) => r.id === t.role_id)?.color ?? "#8E8E93" }} />
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                <span className="sub shrink-0 text-[12px] text-muted">{t.assignee_id && !t.is_personal ? profileName(d.profiles, t.assignee_id) : t.is_personal ? "Personal" : "Open"}</span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
      </Command.List>
    </Command>
  );
}

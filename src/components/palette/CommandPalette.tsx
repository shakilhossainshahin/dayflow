"use client";

import { Command } from "cmdk";
import {
  CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Download, Inbox, Monitor, Moon, Plus, Search, Settings, Sparkles, Sun,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { parseQuickAdd } from "@/lib/quick-add";
import { addDays, formatDateShort, formatTime, todayISO } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { downloadBackup } from "@/components/settings/backup";

export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPaletteOpen);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} variant="top" title={undefined}>
      {open && <PaletteBody />}
    </Sheet>
  );
}

const itemCls =
  "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] data-[selected=true]:bg-ios-blue data-[selected=true]:text-white [&[data-selected=true]_.sub]:text-white/75";

function PaletteBody() {
  const [query, setQuery] = useState("");
  const ui = useUI();
  const tasks = useTaskStore((s) => s.tasks);
  const categories = useTaskStore((s) => s.categories);
  const addTask = useTaskStore((s) => s.addTask);
  const hour12 = useSettings((s) => s.hour12);
  const setTheme = useSettings((s) => s.setTheme);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const parsed = query.trim() ? parseQuickAdd(query, ui.selectedDate, categories) : null;
  const step = ui.view === "week" ? 7 : 1;

  const run = (fn: () => void) => () => {
    fn();
    ui.setPaletteOpen(false);
  };

  const createFromQuery = run(() => {
    if (!parsed?.title) return;
    const t = addTask({
      title: parsed.title,
      date: parsed.date,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      priority: parsed.priority,
      categoryId: parsed.categoryId,
      recurrence: parsed.recurrence ? { type: parsed.recurrence } : undefined,
    });
    ui.setSelectedDate(t.date);
    toast({ title: `Added “${t.title}”`, description: t.startTime ? `${formatDateShort(t.date)} · ${formatTime(t.startTime, hour12)}` : `${formatDateShort(t.date)} · Anytime` }, 2500);
  });

  const recent = useMemo(() => [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 300), [tasks]);

  return (
    <Command label="Command palette" loop className="flex flex-col">
      <div className="flex items-center gap-3 border-b hairline px-4">
        <Search size={18} className="text-muted" />
        <Command.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Type a task to create, or search…"
          className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted/70"
        />
        <kbd className="rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11px] text-muted dark:bg-white/10">esc</kbd>
      </div>
      <Command.List className="max-h-[56vh] overflow-y-auto p-2">
        <Command.Empty className="px-3 py-6 text-center text-[13px] text-muted">No results.</Command.Empty>

        {parsed?.title && (
          <Command.Group heading="Create" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted">
            <Command.Item forceMount value={`create ${query}`} onSelect={createFromQuery} className={itemCls}>
              <Sparkles size={17} />
              <span className="min-w-0 flex-1 truncate">
                Create <b>“{parsed.title}”</b>
              </span>
              <span className="sub flex shrink-0 items-center gap-1.5 text-[12px] text-muted">
                {formatDateShort(parsed.date)}
                {parsed.startTime && ` · ${formatTime(parsed.startTime, hour12)}–${formatTime(parsed.endTime!, hour12)}`}
                {parsed.categoryId && ` · ${catMap.get(parsed.categoryId)?.name}`}
                {parsed.priority && ` · ${parsed.priority}`}
                {parsed.recurrence && ` · ${parsed.recurrence}`}
              </span>
            </Command.Item>
          </Command.Group>
        )}

        <Group heading="Go to">
          <Command.Item value="today jump" onSelect={run(() => { ui.setSelectedDate(todayISO()); ui.setView("day"); })} className={itemCls}><CalendarDays size={17} />Today<Kbd>T</Kbd></Command.Item>
          <Command.Item value="day view" onSelect={run(() => ui.setView("day"))} className={itemCls}><CalendarDays size={17} />Day view<Kbd>D</Kbd></Command.Item>
          <Command.Item value="week view" onSelect={run(() => ui.setView("week"))} className={itemCls}><CalendarRange size={17} />Week view<Kbd>W</Kbd></Command.Item>
          <Command.Item value="inbox anytime unscheduled" onSelect={run(() => ui.setView("inbox"))} className={itemCls}><Inbox size={17} />Inbox<Kbd>I</Kbd></Command.Item>
          <Command.Item value="next forward" onSelect={run(() => ui.setSelectedDate(addDays(ui.selectedDate, step)))} className={itemCls}><ChevronRight size={17} />Next {step === 7 ? "week" : "day"}<Kbd>→</Kbd></Command.Item>
          <Command.Item value="previous back" onSelect={run(() => ui.setSelectedDate(addDays(ui.selectedDate, -step)))} className={itemCls}><ChevronLeft size={17} />Previous {step === 7 ? "week" : "day"}<Kbd>←</Kbd></Command.Item>
        </Group>

        <Group heading="Actions">
          <Command.Item value="new task detailed" onSelect={() => ui.openEditor({ defaults: { date: ui.selectedDate, title: query } })} className={itemCls}><Plus size={17} />New task…<Kbd>N</Kbd></Command.Item>
          <Command.Item value="theme light" onSelect={run(() => setTheme("light"))} className={itemCls}><Sun size={17} />Light appearance</Command.Item>
          <Command.Item value="theme dark" onSelect={run(() => setTheme("dark"))} className={itemCls}><Moon size={17} />Dark appearance</Command.Item>
          <Command.Item value="theme system auto" onSelect={run(() => setTheme("system"))} className={itemCls}><Monitor size={17} />Match system appearance</Command.Item>
          <Command.Item value="export backup download json" onSelect={run(() => downloadBackup())} className={itemCls}><Download size={17} />Export backup</Command.Item>
          <Command.Item value="settings preferences" onSelect={run(() => ui.setSettingsOpen(true))} className={itemCls}><Settings size={17} />Settings<Kbd>,</Kbd></Command.Item>
        </Group>

        {recent.length > 0 && (
          <Group heading="Tasks">
            {recent.map((t) => {
              const c = catMap.get(t.categoryId);
              return (
                <Command.Item
                  key={t.id}
                  value={`${t.title} ${c?.name ?? ""} ${t.notes ?? ""} ${t.id}`}
                  onSelect={run(() => {
                    ui.setSelectedDate(t.date);
                    if (ui.view === "inbox" && t.startTime) ui.setView("day");
                    ui.openEditor({ taskId: t.id, occurrenceDate: t.date });
                  })}
                  className={itemCls}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c?.color ?? "#8E8E93" }} />
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  <span className="sub shrink-0 text-[12px] text-muted">
                    {formatDateShort(t.date)}{t.startTime ? ` · ${formatTime(t.startTime, hour12)}` : ""}
                  </span>
                </Command.Item>
              );
            })}
          </Group>
        )}
      </Command.List>
    </Command>
  );
}

function Group({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <Command.Group
      heading={heading}
      className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted"
    >
      {children}
    </Command.Group>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="sub ml-auto font-mono text-[11px] text-muted">{children}</kbd>;
}

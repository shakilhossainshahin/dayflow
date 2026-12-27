"use client";

import { Bot, Copy, Eye, EyeOff, Plus, Send, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { WEBHOOK_EVENTS, type Webhook } from "@/types/db";
import { Button, Field, inputCls } from "@/components/shared/bits";
import { friendlyError } from "@/lib/errors";
import { timeAgo } from "@/lib/datetime";
import { useData } from "@/store/data";
import { useNow } from "@/hooks/useNow";
import { toast } from "@/store/toasts";
import { cn } from "@/lib/cn";

const DEFAULT_EVENTS = ["task.created", "task.assigned", "task.available", "task.due_soon", "task.overdue", "task.submitted", "extension.requested"];

const SAMPLE = `POST <your URL>
Authorization: Bearer <secret>
X-Dayflow-Event: task.created

{
  "event": "task.created",
  "occurred_at": "2026-12-28T09:00:00Z",
  "workspace": { "id": "…", "name": "…" },
  "task": {
    "id": "…", "title": "Design banner", "status": "todo",
    "priority": "high", "due_at": "2026-12-28T12:00:00Z",
    "role": { "id": "…", "name": "Design" },
    "assignee": { "id": "…", "name": "Rafi", "email": "…" },
    "url": "https://…/?task=…"
  },
  "actor": { "id": "…", "name": "Shakil" },
  "data": { … }
}`;

export function AgentSection() {
  const d = useData();
  const [status, setStatus] = useState<Record<string, { status_code: number | null; error: string | null; last_called_at: string | null }>>({});
  const [adding, setAdding] = useState(d.webhooks.length === 0);
  const [showDocs, setShowDocs] = useState(false);

  const refresh = () => d.webhookStatus().then(setStatus).catch(() => {});
  useEffect(() => { void refresh(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.webhooks.length]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12.5px] text-muted">
        Connect an AI agent or automation (n8n, Make, Zapier, Slack workflow, your own bot). Dayflow&apos;s server calls your URL the moment a task is created, assigned, due, overdue or submitted — even when nobody has the app open.
      </p>
      {d.webhooks.map((w) => <HookRow key={w.id} w={w} status={status[w.id]} onTested={() => setTimeout(() => void refresh(), 3000)} />)}
      {adding ? <HookForm onDone={() => setAdding(false)} /> : <Button variant="secondary" size="sm" onClick={() => setAdding(true)}><Plus size={14} /> Add agent webhook</Button>}
      <button type="button" onClick={() => setShowDocs(!showDocs)} className="self-start text-[12.5px] font-medium text-ios-blue">{showDocs ? "Hide" : "Show"} payload format</button>
      {showDocs && <pre className="overflow-x-auto rounded-xl bg-black/[0.05] p-3 font-mono text-[11px] leading-relaxed dark:bg-white/[0.06]">{SAMPLE}</pre>}
    </div>
  );
}

function HookRow({ w, status, onTested }: { w: Webhook; status?: { status_code: number | null; error: string | null; last_called_at: string | null }; onTested: () => void }) {
  const d = useData();
  const [reveal, setReveal] = useState(false);
  const now = useNow();
  const ok = status?.status_code && status.status_code < 300;
  return (
    <div className="rounded-2xl border p-3 hairline">
      <div className="flex items-center gap-2">
        <Bot size={16} className="text-ios-purple" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold">{w.name}</span>
          <span className="block truncate text-[11.5px] text-muted">{w.url}</span>
        </span>
        <label className="flex items-center gap-1 text-[11.5px] text-muted">
          <input type="checkbox" checked={w.active} onChange={(e) => void d.saveWebhook({ ...w, active: e.target.checked }).catch((er) => toast({ title: "Couldn't save", description: friendlyError(er), tone: "error" }))} /> On
        </label>
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted">
        {status?.last_called_at
          ? <>Last call {timeAgo(status.last_called_at, now)}: <b className={ok ? "text-ios-green" : "text-ios-red"}>{status.status_code ?? status.error ?? "pending"}</b></>
          : "Not called yet"} · {w.events.includes("*") ? "all events" : `${w.events.length} events`}
      </p>
      <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-black/[0.04] px-2.5 py-1.5 font-mono text-[11.5px] dark:bg-white/[0.06]">
        <span className="min-w-0 flex-1 truncate">{reveal ? w.secret : "•".repeat(24)}</span>
        <button type="button" aria-label={reveal ? "Hide secret" : "Show secret"} onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff size={13} /> : <Eye size={13} />}</button>
        <button type="button" aria-label="Copy secret" onClick={() => void navigator.clipboard.writeText(w.secret).then(() => toast({ title: "Secret copied" }, 1500))}><Copy size={13} /></button>
      </div>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => void d.testWebhook(w.id).then(() => { toast({ title: "Test sent" }, 1500); onTested(); }).catch((e) => toast({ title: "Test failed", description: friendlyError(e), tone: "error" }))}><Send size={13} /> Send test</Button>
        <Button size="sm" variant="ghost" onClick={() => confirm("Delete this webhook?") && void d.deleteWebhook(w.id)}><Trash2 size={13} /> Delete</Button>
      </div>
    </div>
  );
}

function HookForm({ onDone }: { onDone: () => void }) {
  const d = useData();
  const [name, setName] = useState("AI agent");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>(DEFAULT_EVENTS);
  const [busy, setBusy] = useState(false);
  const toggle = (e: string) => setEvents((x) => (x.includes(e) ? x.filter((y) => y !== e) : [...x, e]));
  return (
    <form className="flex flex-col gap-2.5 rounded-2xl border p-3 hairline" onSubmit={async (e) => {
      e.preventDefault();
      if (!/^https:\/\//.test(url.trim())) return toast({ title: "Use an https:// URL", tone: "error" });
      setBusy(true);
      try { await d.saveWebhook({ name, url, events }); onDone(); toast({ title: "Webhook added" }, 1800); }
      catch (er) { toast({ title: "Couldn't add webhook", description: friendlyError(er), tone: "error" }); }
      finally { setBusy(false); }
    }}>
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
      <Field label="Webhook URL"><input value={url} onChange={(e) => setUrl(e.target.value)} className={inputCls} placeholder="https://your-agent.example.com/dayflow" /></Field>
      <div>
        <p className="mb-1.5 text-[12px] font-medium text-muted">Events</p>
        <div className="flex flex-wrap gap-1.5">
          {WEBHOOK_EVENTS.map((ev) => (
            <button key={ev.value} type="button" onClick={() => toggle(ev.value)} aria-pressed={events.includes(ev.value)}
              className={cn("rounded-full px-2.5 py-1 text-[11.5px] font-medium", events.includes(ev.value) ? "bg-ios-purple text-white" : "bg-black/5 dark:bg-white/10")}>{ev.label}</button>
          ))}
        </div>
      </div>
      <div className="flex gap-2"><Button type="submit" size="sm" disabled={busy}>Save</Button><Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}

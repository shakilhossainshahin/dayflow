"use client";

import { Bell, Bot, Building2, Keyboard, LogOut, Palette, Plug, Plus, User } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { Button, inputCls } from "@/components/shared/bits";
import { SHORTCUTS } from "@/hooks/useHotkeys";
import { friendlyError } from "@/lib/errors";
import { ACCESS_LABEL } from "@/types/db";
import { useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useSettings, type ThemePreference } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { AgentSection } from "./AgentSection";
import { McpSection } from "./McpSection";

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-4">
      <h3 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">{icon}{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-[14px]">{label}</span>{children}</div>;
}

const subPerm = (cb: () => void) => { window.addEventListener("focus", cb); return () => window.removeEventListener("focus", cb); };
const getPerm = () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

export function SettingsSheet() {
  const open = useUI((s) => s.settingsOpen);
  const setOpen = useUI((s) => s.setSettingsOpen);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Settings">
      {open && <Body />}
    </Sheet>
  );
}

function Body() {
  const s = useSettings();
  const session = useSession();
  const m = useMembership();
  const d = useData();
  const admin = m?.access === "admin";
  const [name, setName] = useState(session.profile?.full_name ?? "");
  const [orgName, setOrgName] = useState(d.org?.name ?? "");
  const [tick, setTick] = useState(0);
  const perm = useSyncExternalStore(subPerm, getPerm, () => "default");
  const fail = (e: unknown) => toast({ title: "Couldn't save", description: friendlyError(e), tone: "error" });

  return (
    <div className="divide-y hairline" key={tick}>
      <Section icon={<User size={14} />} title="Profile">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void session.updateProfile(name).then(() => toast({ title: "Saved" }, 1500)).catch(fail); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} aria-label="Your name" />
          <Button type="submit" size="sm" variant="secondary">Save</Button>
        </form>
        <p className="text-[12px] text-muted">{session.user?.email} · {m ? ACCESS_LABEL[m.access] : ""}{m?.role_id ? ` · ${d.roles.find((r) => r.id === m.role_id)?.name ?? ""}` : ""}</p>
      </Section>

      <Section icon={<Palette size={14} />} title="Appearance">
        <Row label="Theme">
          <Segmented<ThemePreference> size="sm" value={s.theme} onChange={s.setTheme} options={[{ value: "system", label: "Auto" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
        </Row>
        <Row label="Time format">
          <Segmented size="sm" value={s.hour12 ? "12" : "24"} onChange={(v) => s.setHour12(v === "12")} options={[{ value: "12", label: "12h" }, { value: "24", label: "24h" }]} />
        </Row>
      </Section>

      <Section icon={<Bell size={14} />} title="Notifications">
        <Row label="Desktop / phone alerts">
          {perm === "granted" ? <span className="text-[13px] font-semibold text-ios-green">On</span>
            : perm === "denied" ? <span className="text-[12px] text-muted">Blocked in browser settings</span>
            : perm === "unsupported" ? <span className="text-[12px] text-muted">Not supported here</span>
            : <Button size="sm" onClick={() => void Notification.requestPermission().then(() => setTick(tick + 1))}>Enable</Button>}
        </Row>
        <p className="text-[12px] text-muted">New tasks, deadlines and reviews arrive instantly while Dayflow is open. For alerts when it&apos;s closed, connect an agent below (e.g. one that messages you on Slack or WhatsApp).</p>
      </Section>

      {admin && d.org && (
        <Section icon={<Building2 size={14} />} title="Workspace">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void d.updateOrg({ name: orgName.trim() }).then(() => { toast({ title: "Saved" }, 1500); void session.refreshMemberships(); }).catch(fail); }}>
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className={inputCls} aria-label="Workspace name" />
            <Button type="submit" size="sm" variant="secondary">Save</Button>
          </form>
          <div>
            <p className="mb-2 text-[14px]">Work days <span className="text-[12px] text-muted">(for “Work days” repeating tasks)</span></p>
            <div className="flex gap-1.5">
              {DAYS.map((l, i) => {
                const on = d.org!.work_days.includes(i);
                return (
                  <button key={i} type="button" aria-label={DAY_NAMES[i]} aria-pressed={on}
                    onClick={() => void d.updateOrg({ work_days: on ? d.org!.work_days.filter((x) => x !== i) : [...d.org!.work_days, i].sort() }).catch(fail)}
                    className={cn("grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold", on ? "bg-ios-blue text-white" : "bg-black/5 text-muted dark:bg-white/10")}>{l}</button>
                );
              })}
            </div>
          </div>
          <Row label="Timezone">
            <select value={d.org.timezone} onChange={(e) => void d.updateOrg({ timezone: e.target.value }).catch(fail)} className={cn(inputCls, "w-auto py-1.5")}>
              {["Asia/Dhaka", "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "UTC"].map((z) => <option key={z}>{z}</option>)}
            </select>
          </Row>
        </Section>
      )}

      {admin && (
        <Section icon={<Bot size={14} />} title="AI agent & automations">
          <AgentSection />
        </Section>
      )}

      {admin && (
        <Section icon={<Plug size={14} />} title="AI model access (MCP)">
          <McpSection />
        </Section>
      )}

      <Section icon={<Building2 size={14} />} title="Workspaces">
        {session.memberships.map((x) => (
          <button key={x.org_id} type="button" onClick={() => { session.setOrg(x.org_id); useUI.getState().setSettingsOpen(false); }}
            className={cn("flex items-center justify-between rounded-xl px-3 py-2 text-left text-[14px]", x.org_id === session.orgId ? "bg-ios-blue/10 font-semibold text-ios-blue" : "hover:bg-black/5 dark:hover:bg-white/10")}>
            {x.organization.name}<span className="text-[11.5px] font-normal text-muted">{ACCESS_LABEL[x.access]}</span>
          </button>
        ))}
        <JoinOrCreate />
      </Section>

      <Section icon={<Keyboard size={14} />} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="contents"><dt><kbd className="rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11.5px] dark:bg-white/10">{k}</kbd></dt><dd className="text-muted">{v}</dd></div>
          ))}
        </dl>
      </Section>

      <div className="px-5 py-4">
        <Button variant="secondary" onClick={() => void session.signOut()} className="w-full text-ios-red"><LogOut size={15} /> Sign out</Button>
      </div>
    </div>
  );
}

function JoinOrCreate() {
  const session = useSession();
  const [mode, setMode] = useState<"none" | "join" | "create">("none");
  const [v, setV] = useState("");
  if (mode === "none")
    return (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => setMode("join")}>Join with code</Button>
        <Button size="sm" variant="ghost" onClick={() => setMode("create")}><Plus size={13} /> New workspace</Button>
      </div>
    );
  return (
    <form className="flex gap-2" onSubmit={(e) => {
      e.preventDefault();
      const p = mode === "join" ? session.joinOrg(v) : session.createOrg(v);
      void p.then(() => { setMode("none"); setV(""); useUI.getState().setSettingsOpen(false); }).catch((er) => toast({ title: "Couldn't do that", description: friendlyError(er), tone: "error" }));
    }}>
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} className={inputCls} placeholder={mode === "join" ? "Invite code" : "Workspace name"} />
      <Button type="submit" size="sm">{mode === "join" ? "Join" : "Create"}</Button>
    </form>
  );
}

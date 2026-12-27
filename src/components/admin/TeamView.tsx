"use client";

import { Check, Copy, Link2, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { Access } from "@/types/db";
import { ACCESS_LABEL } from "@/types/db";
import { Avatar, Button, Field, RoleChip, inputCls } from "@/components/shared/bits";
import { formatDateTime } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { ROLE_COLORS } from "@/lib/taskLogic";
import { profileName, useData } from "@/store/data";
import { useMembership } from "@/store/session";
import { useSettings } from "@/store/settings";
import { useNow } from "@/hooks/useNow";
import { toast } from "@/store/toasts";
import { cn } from "@/lib/cn";

const fail = (e: unknown) => toast({ title: "Couldn't save", description: friendlyError(e), tone: "error" });

export function TeamView() {
  const m = useMembership();
  const admin = m?.access === "admin";
  return (
    <div className="grid h-full gap-4 overflow-y-auto pb-28 lg:grid-cols-[1.4fr_1fr] lg:pb-8">
      <Members admin={admin} />
      <div className="flex flex-col gap-4">
        <Roles admin={admin} />
        {admin && <Invites />}
      </div>
    </div>
  );
}

function Members({ admin }: { admin: boolean }) {
  const d = useData();
  const me = useMembership()?.user_id;
  const sorted = [...d.members].sort((a, b) => Number(b.active) - Number(a.active) || profileName(d.profiles, a.user_id).localeCompare(profileName(d.profiles, b.user_id)));
  return (
    <section className="card self-start rounded-[24px] p-3">
      <h3 className="px-2 pb-2 text-[16px] font-bold">People · {d.members.filter((x) => x.active).length}</h3>
      <ul className="flex flex-col divide-y hairline">
        {sorted.map((x) => (
          <li key={x.user_id} className={cn("flex flex-col gap-2.5 px-2 py-3 sm:flex-row sm:items-center", !x.active && "opacity-50")}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar id={x.user_id} name={profileName(d.profiles, x.user_id)} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{profileName(d.profiles, x.user_id)}{x.user_id === me && <span className="ml-1 text-[11px] font-normal text-muted">(you)</span>}</p>
                <p className="truncate text-[12px] text-muted">{d.profiles[x.user_id]?.email}</p>
              </div>
              {admin && x.user_id !== me && (
                <button type="button" onClick={() => void d.updateMember(x.user_id, { active: !x.active }).catch(fail)}
                  className={cn("shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold sm:hidden", x.active ? "bg-ios-red/10 text-ios-red" : "bg-ios-blue/10 text-ios-blue")}>{x.active ? "Remove" : "Restore"}</button>
              )}
              {!admin && <span className="flex shrink-0 flex-col items-end gap-0.5"><RoleChip role={d.roles.find((r) => r.id === x.role_id)} small /><span className="text-[11px] text-muted">{ACCESS_LABEL[x.access]}</span></span>}
            </div>
            {admin && (
              <div className="grid grid-cols-2 gap-2 pl-[52px] sm:flex sm:items-center sm:pl-0">
                <select value={x.role_id ?? ""} onChange={(e) => void d.updateMember(x.user_id, { roleId: e.target.value || null }).catch(fail)} className={cn(inputCls, "py-2 text-[13px] sm:w-auto")} aria-label="Role">
                  <option value="">No role</option>
                  {d.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <select value={x.access} onChange={(e) => void d.updateMember(x.user_id, { access: e.target.value as Access }).catch(fail)} className={cn(inputCls, "py-2 text-[13px] sm:w-auto")} aria-label="Access">
                  {(["member", "manager", "admin"] as Access[]).map((a) => <option key={a} value={a}>{ACCESS_LABEL[a]}</option>)}
                </select>
                {x.user_id !== me && (
                  <span className="hidden sm:block"><Button size="sm" variant="ghost" onClick={() => void d.updateMember(x.user_id, { active: !x.active }).catch(fail)}>{x.active ? "Remove" : "Restore"}</Button></span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="px-2 pt-2 text-[11.5px] text-muted">Admin: everything. Manager: create, assign and review tasks. Member: their own and their role&apos;s tasks.</p>
    </section>
  );
}

function Roles({ admin }: { admin: boolean }) {
  const d = useData();
  const [name, setName] = useState("");
  const [color, setColor] = useState(ROLE_COLORS[0]);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  return (
    <section className="card rounded-[24px] p-3">
      <h3 className="px-2 pb-2 text-[16px] font-bold">Roles</h3>
      <ul className="flex flex-col gap-1">
        {d.roles.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5">
            <button type="button" disabled={!admin} aria-label={`Change color of ${r.name}`}
              onClick={() => void d.saveRole({ ...r, color: ROLE_COLORS[(ROLE_COLORS.indexOf(r.color) + 1) % ROLE_COLORS.length] }).catch(fail)}
              className="h-5 w-5 shrink-0 rounded-full ring-2 ring-white/60" style={{ background: r.color }} />
            {editing === r.id ? (
              <form className="flex flex-1 gap-1" onSubmit={(e) => { e.preventDefault(); void d.saveRole({ ...r, name: editName.trim() }).then(() => setEditing(null)).catch(fail); }}>
                <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} className={cn(inputCls, "py-1")} />
                <button type="submit" aria-label="Save"><Check size={15} /></button>
                <button type="button" aria-label="Cancel" onClick={() => setEditing(null)}><X size={15} /></button>
              </form>
            ) : (
              <button type="button" disabled={!admin} onClick={() => { setEditing(r.id); setEditName(r.name); }} className="flex-1 truncate text-left text-[14px]">{r.name}</button>
            )}
            <span className="text-[11.5px] tabular-nums text-muted">{d.members.filter((x) => x.active && x.role_id === r.id).length} people</span>
            {admin && <button type="button" aria-label={`Delete ${r.name}`} onClick={() => confirm(`Delete role “${r.name}”? People and tasks keep working without it.`) && void d.deleteRole(r.id).catch(fail)} className="text-muted hover:text-ios-red"><Trash2 size={14} /></button>}
          </li>
        ))}
      </ul>
      {admin && (
        <form className="mt-2 flex items-center gap-2 px-1" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; void d.saveRole({ name: name.trim(), color }).then(() => { setName(""); setColor(ROLE_COLORS[(ROLE_COLORS.indexOf(color) + 1) % ROLE_COLORS.length]); }).catch(fail); }}>
          <button type="button" aria-label="Pick color" onClick={() => setColor(ROLE_COLORS[(ROLE_COLORS.indexOf(color) + 1) % ROLE_COLORS.length])} className="h-6 w-6 shrink-0 rounded-full" style={{ background: color }} />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New role, e.g. Designer" className={cn(inputCls, "py-2")} />
          <Button type="submit" size="sm"><Plus size={14} /></Button>
        </form>
      )}
    </section>
  );
}

function Invites() {
  const d = useData();
  const hour12 = useSettings((s) => s.hour12);
  const [roleId, setRoleId] = useState<string>(d.roles[0]?.id ?? "");
  const [access, setAccess] = useState<Access>("member");
  const [uses, setUses] = useState("25");
  const [days, setDays] = useState("14");
  const [email, setEmail] = useState("");
  const now = useNow();
  const link = (code: string) => `${window.location.origin}/?invite=${code}`;
  const copy = (code: string) => navigator.clipboard.writeText(link(code)).then(() => toast({ title: "Invite link copied" }, 1800));
  const active = d.invites.filter((i) => !i.revoked && (!i.expires_at || Date.parse(i.expires_at) > now) && (i.max_uses === null || i.uses < i.max_uses));
  return (
    <section className="card rounded-[24px] p-3">
      <h3 className="px-2 pb-1 text-[16px] font-bold">Invite people</h3>
      <p className="px-2 pb-2 text-[12px] text-muted">Send the link. They sign up and land in the right role automatically.</p>
      <form className="grid grid-cols-2 gap-2 px-1" onSubmit={(e) => {
        e.preventDefault();
        void d.createInvite({ role_id: roleId || null, access, max_uses: uses ? Number(uses) : null, days: Number(days) || 14, email })
          .then((inv) => { void copy(inv.code); setEmail(""); }).catch(fail);
      }}>
        <Field label="Role"><select value={roleId} onChange={(e) => setRoleId(e.target.value)} className={inputCls}><option value="">No role</option>{d.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        <Field label="Access"><select value={access} onChange={(e) => setAccess(e.target.value as Access)} className={inputCls}>{(["member", "manager", "admin"] as Access[]).map((a) => <option key={a} value={a}>{ACCESS_LABEL[a]}</option>)}</select></Field>
        <Field label="Max uses"><input type="number" min={1} value={uses} onChange={(e) => setUses(e.target.value)} className={inputCls} /></Field>
        <Field label="Expires in (days)"><input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} className={inputCls} /></Field>
        <div className="col-span-2"><Field label="Only for this email (optional)"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="person@company.com" /></Field></div>
        <Button type="submit" className="col-span-2"><Link2 size={15} /> Create & copy link</Button>
      </form>
      {active.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y hairline">
          {active.map((i) => (
            <li key={i.id} className="flex items-center gap-2 px-2 py-2 text-[12.5px]">
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[12px]">{i.code}</span>
                <span className="block text-[11px] text-muted">{d.roles.find((r) => r.id === i.role_id)?.name ?? "No role"} · {ACCESS_LABEL[i.access]} · {i.uses}/{i.max_uses ?? "∞"} used{i.expires_at ? ` · until ${formatDateTime(i.expires_at, hour12)}` : ""}{i.email ? ` · ${i.email}` : ""}</span>
              </span>
              <button type="button" aria-label="Copy link" onClick={() => void copy(i.code)} className="text-ios-blue"><Copy size={15} /></button>
              <button type="button" aria-label="Revoke" onClick={() => void d.revokeInvite(i.id).catch(fail)} className="text-muted hover:text-ios-red"><X size={15} /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

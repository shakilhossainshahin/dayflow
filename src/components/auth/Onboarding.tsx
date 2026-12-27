"use client";

import { motion } from "framer-motion";
import { Building2, LogOut, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Field, inputCls } from "@/components/shared/bits";
import { friendlyError } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/store/session";

interface Preview { workspace: string; role: string | null; access: string; valid: boolean }

export function Onboarding({ inviteCode, onDone }: { inviteCode?: string | null; onDone?: () => void }) {
  const s = useSession();
  const [name, setName] = useState("");
  const [code, setCode] = useState(inviteCode ?? "");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const c = code.trim();
    if (c.length < 6) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await supabase().rpc("invite_preview", { p_code: c });
      if (live) setPreview((r.data as Preview) ?? null);
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [code]);

  const run = async (kind: "create" | "join") => {
    setError(null);
    setBusy(kind);
    try {
      if (kind === "create") await s.createOrg(name);
      else await s.joinOrg(code);
      onDone?.();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative z-10 flex w-full max-w-3xl flex-col gap-5"
    >
      <div className="text-center">
        <h1 className="text-[26px] font-bold tracking-tight">Welcome{s.profile?.full_name ? `, ${s.profile.full_name.split(" ")[0]}` : ""}</h1>
        <p className="text-[14px] text-muted">Join your team with an invite code, or start a new workspace.</p>
      </div>
      {error && <p role="alert" className="mx-auto rounded-xl bg-ios-red/10 px-3 py-2 text-[13px] font-medium text-ios-red">{error}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={(e) => { e.preventDefault(); void run("join"); }} className="glass-strong flex flex-col gap-3 rounded-[24px] p-6">
          <Ticket className="text-ios-blue" size={26} strokeWidth={1.6} />
          <h2 className="text-[17px] font-semibold">Join a team</h2>
          <p className="text-[13px] text-muted">Your admin gives you an invite link or code.</p>
          <Field label="Invite code">
            <input className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. 3f9a1c07b2" />
          </Field>
          {preview && code.trim().length >= 6 && (
            <p className={`rounded-xl px-3 py-2 text-[12.5px] ${preview.valid ? "bg-ios-blue/10 text-ios-blue" : "bg-ios-red/10 text-ios-red"}`}>
              {preview.valid
                ? `You'll join “${preview.workspace}”${preview.role ? ` as ${preview.role}` : ""} (${preview.access}).`
                : "This invite is no longer valid."}
            </p>
          )}
          <Button type="submit" disabled={!code.trim() || busy !== null} className="mt-auto">{busy === "join" ? "Joining…" : "Join team"}</Button>
        </form>
        <form onSubmit={(e) => { e.preventDefault(); void run("create"); }} className="glass-strong flex flex-col gap-3 rounded-[24px] p-6">
          <Building2 className="text-ios-purple" size={26} strokeWidth={1.6} />
          <h2 className="text-[17px] font-semibold">Create a workspace</h2>
          <p className="text-[13px] text-muted">You&apos;ll be the admin: create roles, invite people and assign tasks.</p>
          <Field label="Workspace name">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kinetiq Solution" />
          </Field>
          <Button type="submit" variant="secondary" disabled={!name.trim() || busy !== null} className="mt-auto">{busy === "create" ? "Creating…" : "Create workspace"}</Button>
        </form>
      </div>
      <button type="button" onClick={() => void s.signOut()} className="mx-auto flex items-center gap-1.5 text-[13px] text-muted hover:text-[var(--fg)]">
        <LogOut size={14} /> Sign out ({s.user?.email})
      </button>
    </motion.div>
  );
}

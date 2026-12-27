"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { Logo } from "@/components/shell/Logo";
import { Segmented } from "@/components/ui/Segmented";
import { Button, Field, inputCls } from "@/components/shared/bits";
import { friendlyError } from "@/lib/errors";
import { useSession } from "@/store/session";

type Mode = "signin" | "signup" | "forgot";

export function AuthScreen({ inviteCode }: { inviteCode?: string | null }) {
  const [mode, setMode] = useState<Mode>(inviteCode ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const s = useSession();

  const submit = async () => {
    setError(null);
    setInfo(null);
    if (mode !== "forgot" && password.length < 8) return setError("Password must be at least 8 characters.");
    if (mode === "signup" && !name.trim()) return setError("Enter your name.");
    setBusy(true);
    try {
      if (mode === "signin") await s.signIn(email, password);
      else if (mode === "signup") await s.signUp(name, email, password);
      else {
        await s.resetPassword(email);
        setInfo("If that email has an account, a reset link is on its way.");
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="glass-strong relative z-10 w-full max-w-sm rounded-[32px] p-7 shadow-[0_30px_80px_-20px_rgb(31_38_135/0.35)]"
    >
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <motion.div initial={{ rotate: -8, scale: 0.8 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
          className="rounded-[20px] shadow-[0_18px_40px_-10px_rgb(94_92_230/0.7)]"><Logo size={64} /></motion.div>
        <div>
          <h1 className="bg-gradient-to-br from-[#0a84ff] to-[#bf5af2] bg-clip-text text-[32px] font-extrabold tracking-tight text-transparent">Dayflow</h1>
          <p className="text-[13px] text-muted">
            {inviteCode ? "Create an account or sign in to join your team." : "Plan, assign and deliver work on time."}
          </p>
          {!inviteCode && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {["Roles & teams", "Deadlines", "Live alerts"].map((t) => <span key={t} className="rounded-full bg-ios-blue/10 px-2.5 py-1 text-[11px] font-semibold text-ios-blue">{t}</span>)}
            </div>
          )}
        </div>
      </div>
      {mode !== "forgot" && (
        <Segmented
          className="mb-5 w-full"
          value={mode}
          onChange={(v) => { setMode(v); setError(null); }}
          options={[{ value: "signin", label: "Sign in" }, { value: "signup", label: "Create account" }]}
        />
      )}
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-3.5">
        {mode === "signup" && (
          <Field label="Full name">
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" />
          </Field>
        )}
        <Field label="Email">
          <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@company.com" />
        </Field>
        {mode !== "forgot" && (
          <Field label="Password">
            <input
              className={inputCls}
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder="At least 8 characters"
            />
          </Field>
        )}
        {error && <p role="alert" className="rounded-xl bg-ios-red/10 px-3 py-2 text-[12.5px] font-medium text-ios-red">{error}</p>}
        {info && <p className="rounded-xl bg-ios-green/10 px-3 py-2 text-[12.5px] font-medium text-ios-green">{info}</p>}
        <Button type="submit" disabled={busy} className="btn-grad mt-1 w-full py-3 text-[15px]">
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
        </Button>
      </form>
      <div className="mt-4 text-center text-[12.5px]">
        {mode === "signin" && (
          <button type="button" onClick={() => { setMode("forgot"); setError(null); }} className="text-ios-blue hover:underline">Forgot password?</button>
        )}
        {mode === "forgot" && (
          <button type="button" onClick={() => { setMode("signin"); setInfo(null); }} className="text-ios-blue hover:underline">Back to sign in</button>
        )}
      </div>
    </motion.div>
  );
}

export function NewPasswordScreen() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const updatePassword = useSession((s) => s.updatePassword);
  return (
    <div className="glass-strong relative z-10 w-full max-w-sm rounded-[28px] p-7">
      <h1 className="mb-1 text-[20px] font-bold">Set a new password</h1>
      <p className="mb-4 text-[13px] text-muted">Choose a password with at least 8 characters.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.length < 8) return setError("Password must be at least 8 characters.");
          setBusy(true);
          try { await updatePassword(pw); } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
        }}
        className="flex flex-col gap-3"
      >
        <input className={inputCls} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="New password" />
        {error && <p className="text-[12.5px] text-ios-red">{error}</p>}
        <Button type="submit" disabled={busy}>Save password</Button>
      </form>
    </div>
  );
}

"use client";

import { Clock, TriangleAlert } from "lucide-react";
import type { Role, TaskStatus } from "@/types/db";
import { avatarColor, initials, STATUS_META } from "@/lib/taskLogic";
import { dueLabel } from "@/lib/datetime";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { cn } from "@/lib/cn";

export function Avatar({ id, name, size = 26 }: { id: string; name: string; size?: number }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: avatarColor(id) }}
      title={name}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function StatusPill({ status, small }: { status: TaskStatus; small?: boolean }) {
  const m = STATUS_META[status];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-full font-semibold", small ? "px-1.5 py-px text-[10.5px]" : "px-2 py-0.5 text-[11.5px]")}
      style={{ color: m.color, background: `color-mix(in srgb, ${m.color} 14%, transparent)` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {m.label}
    </span>
  );
}

export function RoleChip({ role, small }: { role?: Role | null; small?: boolean }) {
  if (!role) return null;
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-full font-medium", small ? "px-1.5 py-px text-[10.5px]" : "px-2 py-0.5 text-[11.5px]")}
      style={{ color: role.color, background: `color-mix(in srgb, ${role.color} 13%, transparent)` }}
    >
      {role.name}
    </span>
  );
}

export function DueBadge({ due, done, small }: { due: string | null; done?: boolean; small?: boolean }) {
  const now = useNow();
  const hour12 = useSettings((s) => s.hour12);
  if (!due || !now) return null;
  const { text, tone } = dueLabel(due, now, hour12);
  const shown = done ? text.replace(/^Overdue by .*/, "Was due " + new Date(due).toLocaleDateString(undefined, { month: "short", day: "numeric" })) : text;
  const color = done ? "var(--muted)" : tone === "overdue" ? "#FF453A" : tone === "soon" ? "#FF9F0A" : "var(--muted)";
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium", small ? "text-[11px]" : "text-[12px]")} style={{ color }}>
      {tone === "overdue" && !done ? <TriangleAlert size={small ? 11 : 12} /> : <Clock size={small ? 11 : 12} />}
      {shown}
    </span>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      <div className="text-ios-blue">{icon}</div>
      <p className="text-[16px] font-semibold">{title}</p>
      {body && <p className="max-w-sm text-[13px] text-muted">{body}</p>}
      {action}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl bg-black/[0.05] px-3 py-2.5 text-[14px] outline-none transition placeholder:text-muted/70 focus:bg-white focus:shadow-[0_0_0_3px_rgb(10_132_255/0.25)] dark:bg-white/[0.08] dark:focus:bg-white/10";

export function Button({
  children, onClick, variant = "primary", type = "button", disabled, className, size = "md",
}: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary" | "secondary" | "danger" | "ghost";
  type?: "button" | "submit"; disabled?: boolean; className?: string; size?: "sm" | "md";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "px-3 py-1.5 text-[12.5px]" : "px-4 py-2.5 text-[14px]",
        variant === "primary" && "bg-ios-blue text-white shadow-[0_4px_14px_rgb(10_132_255/0.3)]",
        variant === "secondary" && "bg-black/[0.06] hover:bg-black/[0.09] dark:bg-white/10 dark:hover:bg-white/15",
        variant === "danger" && "bg-ios-red text-white",
        variant === "ghost" && "text-muted hover:bg-black/5 hover:text-[var(--fg)] dark:hover:bg-white/10",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[11.5px] text-muted">{hint}</span>}
    </label>
  );
}

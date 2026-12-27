"use client";

import { motion } from "framer-motion";
import { Settings } from "lucide-react";
import { ACCESS_LABEL } from "@/types/db";
import { Avatar } from "@/components/shared/bits";
import { useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { MiniCalendar } from "./MiniCalendar";
import { Logo } from "./Logo";
import { NAV } from "./nav";
import { useBadges } from "./useBadges";

const TONE: Record<string, string> = { red: "bg-ios-red text-white", purple: "bg-ios-purple text-white", orange: "bg-ios-orange text-white" };

export function Sidebar({ today }: { today: string }) {
  const view = useUI((s) => s.view);
  const setView = useUI((s) => s.setView);
  const setSettingsOpen = useUI((s) => s.setSettingsOpen);
  const m = useMembership();
  const profile = useSession((s) => s.profile);
  const org = useData((s) => s.org);
  const roles = useData((s) => s.roles);
  const badges = useBadges();
  const manager = m?.access === "admin" || m?.access === "manager";
  const role = roles.find((r) => r.id === m?.role_id);

  return (
    <aside className="glass hidden w-[256px] shrink-0 flex-col gap-5 rounded-[26px] p-4 lg:flex">
      <div className="flex items-center gap-2.5 px-1">
        <Logo />
        <div className="min-w-0">
          <p className="text-[17px] font-bold leading-tight tracking-tight">Dayflow</p>
          <p className="truncate text-[11.5px] text-muted">{org?.name}</p>
        </div>
      </div>
      <nav className="flex flex-col gap-0.5" aria-label="Views">
        {NAV.filter((n) => !n.manager || manager).map(({ view: v, label, icon: Icon }) => {
          const active = v === view;
          const b = badges[v];
          return (
            <button key={v} type="button" onClick={() => setView(v)} aria-current={active ? "page" : undefined}
              className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition", active ? "text-white" : "hover:bg-black/5 dark:hover:bg-white/10")}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-xl bg-ios-blue shadow-[0_4px_14px_rgb(10_132_255/0.35)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <Icon size={17} strokeWidth={1.75} />{label}
              {b && <span className={cn("ml-auto min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold", active ? "bg-white/25 text-white" : b.tone ? TONE[b.tone] : "bg-black/5 text-muted dark:bg-white/10")}>{b.n}</span>}
            </button>
          );
        })}
      </nav>
      <MiniCalendar today={today} />
      <button type="button" onClick={() => setSettingsOpen(true)} className="mt-auto flex items-center gap-2.5 rounded-2xl px-2 py-2 text-left transition hover:bg-black/5 dark:hover:bg-white/10">
        {m && <Avatar id={m.user_id} name={profile?.full_name || "?"} size={32} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold">{profile?.full_name}</span>
          <span className="block truncate text-[11.5px] text-muted">{m ? ACCESS_LABEL[m.access] : ""}{role ? ` · ${role.name}` : ""}</span>
        </span>
        <Settings size={16} className="text-muted" />
      </button>
    </aside>
  );
}

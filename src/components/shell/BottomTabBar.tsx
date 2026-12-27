"use client";

import { motion } from "framer-motion";
import { Bell, LayoutGrid, Monitor, Moon, Plus, Search, Settings, Sun } from "lucide-react";
import { useState } from "react";
import { ACCESS_LABEL } from "@/types/db";
import { Avatar } from "@/components/shared/bits";
import { Sheet } from "@/components/ui/Sheet";
import { useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useSettings } from "@/store/settings";
import { useUI, type View } from "@/store/ui";
import { cn } from "@/lib/cn";
import { NAV, type NavItem } from "./nav";
import { useBadges } from "./useBadges";

const TONE: Record<string, string> = { red: "bg-ios-red", purple: "bg-ios-purple", orange: "bg-ios-orange" };
const TILE: Partial<Record<View, string>> = {
  today: "from-[#ff9f0a] to-[#ff375f]", tasks: "from-[#0a84ff] to-[#5e5ce6]", dashboard: "from-[#30d158] to-[#0a84ff]",
  board: "from-[#5e5ce6] to-[#bf5af2]", review: "from-[#ff9f0a] to-[#ffd60a]", team: "from-[#64d2ff] to-[#0a84ff]",
};

/** Phone navigation: floating glass bar with a raised “new task” button in the middle. */
export function BottomTabBar() {
  const view = useUI((s) => s.view);
  const ui = useUI();
  const m = useMembership();
  const manager = m?.access === "admin" || m?.access === "manager";
  const badges = useBadges();
  const items = NAV.filter((n) => !n.manager || manager);
  const order: View[] = manager ? ["dashboard", "tasks", "review"] : ["today", "tasks", "team"];
  const primary = order.map((v) => items.find((n) => n.view === v)!).filter(Boolean);
  const [more, setMore] = useState(false);
  const moreActive = !primary.some((n) => n.view === view);

  const Tab = ({ n }: { n: NavItem }) => {
    const active = n.view === view;
    const b = badges[n.view];
    return (
      <button type="button" onClick={() => ui.setView(n.view)} aria-current={active ? "page" : undefined}
        className={cn("relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold transition-colors", active ? "text-ios-blue" : "text-muted")}>
        {active && <motion.span layoutId="tab-pill" className="absolute inset-1 -z-10 rounded-[18px] bg-ios-blue/12 dark:bg-white/10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
        <span className="relative">
          <n.icon size={22} strokeWidth={active ? 2.2 : 1.7} />
          {b && b.tone && <span className={cn("absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9.5px] font-bold text-white ring-2 ring-[var(--glass-strong)]", TONE[b.tone])}>{b.n}</span>}
        </span>
        {n.label === "My tasks" ? "Tasks" : n.label}
      </button>
    );
  };

  return (
    <>
      <nav aria-label="Views" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:hidden">
        <div className="glass-strong pointer-events-auto relative mx-auto flex max-w-md items-center rounded-[28px] px-1.5 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.35)]">
          {primary.slice(0, 2).map((n) => <Tab key={n.view} n={n} />)}
          <div className="flex w-[72px] shrink-0 justify-center">
            <motion.button type="button" aria-label="New task" whileTap={{ scale: 0.88 }} whileHover={{ scale: 1.04 }} onClick={() => ui.openForm({ personal: !manager })}
              className="btn-grad -mt-8 grid h-[60px] w-[60px] place-items-center rounded-full ring-[5px] ring-white/50 dark:ring-black/40">
              <Plus size={28} strokeWidth={2.6} />
            </motion.button>
          </div>
          {primary.slice(2).map((n) => <Tab key={n.view} n={n} />)}
          <button type="button" onClick={() => setMore(true)} aria-label="More"
            className={cn("relative flex h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold", moreActive ? "text-ios-blue" : "text-muted")}>
            {moreActive && <motion.span layoutId="tab-pill" className="absolute inset-1 -z-10 rounded-[18px] bg-ios-blue/12 dark:bg-white/10" />}
            <LayoutGrid size={22} strokeWidth={moreActive ? 2.2 : 1.7} />More
          </button>
        </div>
      </nav>
      <MoreSheet open={more} onClose={() => setMore(false)} items={items} />
    </>
  );
}

function MoreSheet({ open, onClose, items }: { open: boolean; onClose: () => void; items: NavItem[] }) {
  const ui = useUI();
  const view = useUI((s) => s.view);
  const m = useMembership();
  const profile = useSession((s) => s.profile);
  const org = useData((s) => s.org);
  const roles = useData((s) => s.roles);
  const unread = useData((s) => s.notifications.filter((n) => !n.read_at).length);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const badges = useBadges();
  const role = roles.find((r) => r.id === m?.role_id);
  const go = (v: View) => { onClose(); ui.setView(v); };
  const ThemeIcon = theme === "system" ? Monitor : theme === "light" ? Sun : Moon;
  const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";

  return (
    <Sheet open={open} onClose={onClose} title="Menu">
      <div className="flex flex-col gap-4 px-4 pb-5">
        <button type="button" onClick={() => { onClose(); ui.setSettingsOpen(true); }} className="hero-grad flex items-center gap-3 rounded-[22px] p-4 text-left">
          {m && <span className="rounded-full ring-2 ring-white/60"><Avatar id={m.user_id} name={profile?.full_name || "?"} size={44} /></span>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[16px] font-bold">{profile?.full_name}</span>
            <span className="block truncate text-[12.5px] text-white/80">{m ? ACCESS_LABEL[m.access] : ""}{role ? ` · ${role.name}` : ""} · {org?.name}</span>
          </span>
          <Settings size={18} className="text-white/80" />
        </button>
        <div className="grid grid-cols-3 gap-2.5">
          {items.map((n) => {
            const b = badges[n.view];
            return (
              <button key={n.view} type="button" onClick={() => go(n.view)}
                className={cn("card relative flex flex-col items-center gap-2 rounded-[20px] px-2 py-3.5 text-[12.5px] font-semibold", view === n.view && "ring-2 ring-ios-blue")}>
                <span className={cn("grid h-11 w-11 place-items-center rounded-[14px] bg-gradient-to-br text-white shadow-md", TILE[n.view])}><n.icon size={21} /></span>
                {n.label}
                {b && <span className={cn("absolute right-2 top-2 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10.5px] font-bold text-white", b.tone ? TONE[b.tone] : "bg-ios-gray")}>{b.n}</span>}
              </button>
            );
          })}
        </div>
        <div className="card flex flex-col overflow-hidden rounded-[20px]">
          {[
            { icon: Bell, label: "Notifications", extra: unread ? <span className="rounded-full bg-ios-red px-2 text-[11px] font-bold text-white">{unread}</span> : null, onClick: () => { onClose(); ui.setNotificationsOpen(true); } },
            { icon: Search, label: "Search & commands", extra: null, onClick: () => { onClose(); ui.setPaletteOpen(true); } },
            { icon: ThemeIcon, label: `Theme: ${theme[0].toUpperCase()}${theme.slice(1)}`, extra: <span className="text-[12px] text-muted">Tap to switch</span>, onClick: () => setTheme(next) },
            { icon: Settings, label: "Settings & AI agent", extra: null, onClick: () => { onClose(); ui.setSettingsOpen(true); } },
          ].map((r, i) => (
            <button key={r.label} type="button" onClick={r.onClick} className={cn("flex items-center gap-3 px-4 py-3.5 text-left text-[14.5px] font-medium active:bg-black/5 dark:active:bg-white/10", i > 0 && "border-t hairline")}>
              <r.icon size={19} className="text-ios-blue" /><span className="flex-1">{r.label}</span>{r.extra}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

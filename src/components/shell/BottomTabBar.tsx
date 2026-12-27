"use client";

import { motion } from "framer-motion";
import { Menu, Plus } from "lucide-react";
import { useState } from "react";
import { useMembership } from "@/store/session";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { NAV } from "./nav";
import { useBadges } from "./useBadges";

export function BottomTabBar() {
  const view = useUI((s) => s.view);
  const ui = useUI();
  const m = useMembership();
  const manager = m?.access === "admin" || m?.access === "manager";
  const badges = useBadges();
  const items = NAV.filter((n) => !n.manager || manager);
  const primary = manager ? items.filter((n) => ["today", "tasks", "dashboard", "review"].includes(n.view)) : items;
  const extra = items.filter((n) => !primary.includes(n));
  const [more, setMore] = useState(false);

  return (
    <>
      <motion.button type="button" aria-label="New task" whileTap={{ scale: 0.9 }} onClick={() => ui.openForm({ personal: !manager })}
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-ios-blue text-white shadow-[0_10px_30px_rgb(10_132_255/0.45)] md:hidden">
        <Plus size={26} strokeWidth={2.5} />
      </motion.button>
      {more && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMore(false)}>
          <div className="glass-strong absolute bottom-[calc(env(safe-area-inset-bottom)+80px)] right-3 flex flex-col rounded-2xl p-1.5" onClick={(e) => e.stopPropagation()}>
            {[...extra, { view: "settings" as const, label: "Settings", icon: Menu }].map((n) => (
              <button key={n.view} type="button" onClick={() => { setMore(false); if (n.view === "settings") ui.setSettingsOpen(true); else ui.setView(n.view); }}
                className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-[14px] font-medium hover:bg-black/5 dark:hover:bg-white/10"><n.icon size={18} />{n.label}</button>
            ))}
          </div>
        </div>
      )}
      <nav aria-label="Views" className="glass-strong fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 flex items-center justify-around rounded-[26px] px-2 py-1.5 lg:hidden">
        {primary.map(({ view: v, label, icon: Icon }) => {
          const active = v === view;
          const b = badges[v];
          return (
            <button key={v} type="button" onClick={() => ui.setView(v)} aria-current={active ? "page" : undefined}
              className={cn("relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-semibold transition", active ? "text-ios-blue" : "text-muted")}>
              {active && <motion.span layoutId="tab-pill" className="absolute inset-0 -z-10 rounded-2xl bg-ios-blue/10" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2 : 1.6} />
                {b && b.tone && <span className={cn("absolute -right-2 -top-1 min-w-4 rounded-full px-1 text-[9.5px] font-bold text-white", b.tone === "red" ? "bg-ios-red" : b.tone === "purple" ? "bg-ios-purple" : "bg-ios-orange")}>{b.n}</span>}
              </span>
              {label}
            </button>
          );
        })}
        <button type="button" onClick={() => setMore(!more)} className="flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-semibold text-muted">
          <Menu size={22} strokeWidth={1.6} />More
        </button>
      </nav>
    </>
  );
}

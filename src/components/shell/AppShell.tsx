"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useSyncExternalStore } from "react";
import { DayView } from "@/components/day/DayView";
import { WeekView } from "@/components/week/WeekView";
import { InboxView } from "@/components/inbox/InboxView";
import { TaskEditor } from "@/components/editor/TaskEditor";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { Toaster } from "@/components/ui/Toaster";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useNow } from "@/hooks/useNow";
import { useReminders } from "@/hooks/useReminders";
import { useThemeSync } from "@/hooks/useThemeSync";
import { todayISO } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { useUI } from "@/store/ui";
import { BottomTabBar } from "./BottomTabBar";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

/** True once both persisted stores have loaded from storage (client only). */
function useStoresHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const a = useTaskStore.persist.onFinishHydration(cb);
      const b = useSettings.persist.onFinishHydration(cb);
      return () => { a(); b(); };
    },
    () => useTaskStore.persist.hasHydrated() && useSettings.persist.hasHydrated(),
    () => false,
  );
}

export function AppShell() {
  const hydrated = useStoresHydrated();
  const selectedDate = useUI((s) => s.selectedDate);
  const view = useUI((s) => s.view);
  const now = useNow();
  const today = now ? todayISO(new Date(now)) : "";
  const ready = hydrated && Boolean(selectedDate);

  // Load persisted state on the client (skipHydration keeps SSR markup deterministic).
  useEffect(() => {
    void useTaskStore.persist.rehydrate();
    void useSettings.persist.rehydrate();
  }, []);

  // First run: pick today, seed a sample day, honour the PWA "New task" shortcut.
  useEffect(() => {
    if (!hydrated) return;
    const t = todayISO();
    const ui = useUI.getState();
    if (!ui.selectedDate) ui.setSelectedDate(t);
    useTaskStore.getState().seedDemo(t);
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      ui.openEditor({ defaults: { date: t } });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [hydrated]);

  // Service worker (production only, so dev hot-reload isn't cached).
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useThemeSync(hydrated);
  useHotkeys(ready);
  useReminders(ready);

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <Backdrop />
      {!ready ? (
        <Splash />
      ) : (
        <div className="relative z-10 mx-auto flex h-full w-full max-w-[1600px] gap-4 px-3 pt-0 sm:px-5 lg:p-4">
          <Sidebar today={today} />
          <main className="flex min-w-0 flex-1 flex-col">
            <Header today={today} />
            <div className="min-h-0 flex-1">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={view}
                  className="h-full"
                  initial={{ opacity: 0, y: 8, scale: 0.995 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.995 }}
                  transition={{ type: "spring", stiffness: 380, damping: 34 }}
                >
                  {view === "day" && <DayView date={selectedDate} />}
                  {view === "week" && <WeekView date={selectedDate} />}
                  {view === "inbox" && <InboxView date={selectedDate} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
          <BottomTabBar />
          <TaskEditor />
          <CommandPalette />
          <SettingsSheet />
          <Toaster />
        </div>
      )}
    </div>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full opacity-70 blur-[120px]" style={{ background: "var(--blob-1)" }} />
      <div className="absolute -right-40 top-1/4 h-[480px] w-[480px] rounded-full opacity-60 blur-[120px]" style={{ background: "var(--blob-2)" }} />
      <div className="absolute -bottom-48 left-1/3 h-[520px] w-[520px] rounded-full opacity-60 blur-[130px]" style={{ background: "var(--blob-3)" }} />
    </div>
  );
}

function Splash() {
  return (
    <div className="relative z-10 grid h-full w-full place-items-center">
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-ios-blue/20 border-t-ios-blue" aria-label="Loading" />
    </div>
  );
}

"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AuthScreen, NewPasswordScreen } from "@/components/auth/AuthScreen";
import { Onboarding } from "@/components/auth/Onboarding";
import { BoardView } from "@/components/admin/BoardView";
import { DashboardView } from "@/components/admin/DashboardView";
import { ReviewView } from "@/components/admin/ReviewView";
import { TeamView } from "@/components/admin/TeamView";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { SettingsSheet } from "@/components/settings/SettingsSheet";
import { ExtensionSheet } from "@/components/tasks/ExtensionSheet";
import { MyTasksView } from "@/components/tasks/MyTasksView";
import { SubmitSheet } from "@/components/tasks/SubmitSheet";
import { TaskDetailSheet } from "@/components/tasks/TaskDetailSheet";
import { TaskFormSheet } from "@/components/tasks/TaskFormSheet";
import { TodayView } from "@/components/today/TodayView";
import { Toaster } from "@/components/ui/Toaster";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useNow } from "@/hooks/useNow";
import { useThemeSync } from "@/hooks/useThemeSync";
import { friendlyError } from "@/lib/errors";
import { todayISO } from "@/lib/time";
import { useData } from "@/store/data";
import { useMembership, useSession } from "@/store/session";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { BottomTabBar } from "./BottomTabBar";
import { Header } from "./Header";
import { NotificationsPanel } from "./NotificationsPanel";
import { Sidebar } from "./Sidebar";

function useSettingsHydrated() {
  return useSyncExternalStore(
    (cb) => useSettings.persist.onFinishHydration(cb),
    () => useSettings.persist.hasHydrated(),
    () => false,
  );
}

function readParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(name);
}

export function AppShell() {
  const status = useSession((s) => s.status);
  const memberships = useSession((s) => s.memberships);
  const settingsReady = useSettingsHydrated();
  const [invite] = useState(() => readParam("invite"));

  useEffect(() => { void useSettings.persist.rehydrate(); }, []);
  useEffect(() => useSession.getState().init(), []);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useThemeSync(settingsReady);

  // Signed in with an invite link while already in a workspace → join it straight away.
  useEffect(() => {
    if (status !== "signed_in" || !invite || !memberships.length) return;
    useSession.getState().joinOrg(invite)
      .then(() => toast({ title: "Joined the workspace" }))
      .catch((e) => toast({ title: "Invite not used", description: friendlyError(e), tone: "error" }))
      .finally(() => window.history.replaceState(null, "", window.location.pathname));
  }, [status, invite, memberships.length]);

  let content: React.ReactNode;
  if (status === "loading") content = <Splash />;
  else if (status === "recovery") content = <Center><NewPasswordScreen /></Center>;
  else if (status === "signed_out") content = <Center><AuthScreen inviteCode={invite} /></Center>;
  else if (!memberships.length) content = <Center><Onboarding inviteCode={invite} onDone={() => window.history.replaceState(null, "", window.location.pathname)} /></Center>;
  else content = <Workspace />;

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <Backdrop />
      {content}
      <Toaster />
    </div>
  );
}

function Workspace() {
  const m = useMembership();
  const orgId = useSession((s) => s.orgId);
  const loading = useData((s) => s.loading);
  const loadedOrg = useData((s) => s.orgId);
  const view = useUI((s) => s.view);
  const selectedDate = useUI((s) => s.selectedDate);
  const now = useNow();
  const today = now ? todayISO(new Date(now)) : "";
  const manager = m?.access === "admin" || m?.access === "manager";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!m || !orgId) return;
    let unsub = () => {};
    let live = true;
    useData.getState().load(orgId, m.user_id, m.access)
      .then(() => { if (live) unsub = useData.getState().subscribe(); })
      .catch((e) => live && setError(friendlyError(e)));
    return () => { live = false; unsub(); };
  }, [orgId, m?.user_id, m?.access]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const ui = useUI.getState();
    if (!ui.selectedDate) ui.setSelectedDate(todayISO());
    if (manager && ui.view === "today" && !sessionStorage.getItem("dayflow:landed")) ui.setView("dashboard");
    sessionStorage.setItem("dayflow:landed", "1");
    const taskParam = readParam("task");
    if (taskParam) { ui.openDetail(taskParam); window.history.replaceState(null, "", window.location.pathname); }
    if (readParam("new") === "1") { ui.openForm({ personal: !manager }); window.history.replaceState(null, "", window.location.pathname); }
  }, [manager]);

  // Members can't open manager-only views.
  useEffect(() => {
    if (!manager && ["dashboard", "board", "review"].includes(view)) useUI.getState().setView("today");
  }, [manager, view]);

  useHotkeys(!!m, manager);

  if (error) return <Center><div className="glass-strong rounded-3xl p-6 text-center"><p className="font-semibold">Couldn&apos;t load your workspace</p><p className="mt-1 text-[13px] text-muted">{error}</p></div></Center>;
  if (loading || loadedOrg !== orgId || !selectedDate) return <Splash />;

  return (
    <div className="relative z-10 mx-auto flex h-full w-full max-w-[1600px] gap-4 px-4 sm:px-6 lg:p-4">
      <Sidebar today={today} />
      <main className="flex min-w-0 flex-1 flex-col">
        <Header today={today} />
        <div className="min-h-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} className="h-full" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}>
              {view === "today" && <TodayView date={selectedDate} />}
              {view === "tasks" && <MyTasksView />}
              {view === "dashboard" && manager && <DashboardView />}
              {view === "board" && manager && <BoardView />}
              {view === "review" && manager && <ReviewView />}
              {view === "team" && <TeamView />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
      <BottomTabBar />
      <TaskDetailSheet />
      <TaskFormSheet />
      <SubmitSheet />
      <ExtensionSheet />
      <NotificationsPanel />
      <CommandPalette />
      <SettingsSheet />
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="relative z-10 flex h-full w-full items-center justify-center overflow-y-auto p-4">{children}</div>;
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="aurora aurora-a -left-40 -top-48 h-[560px] w-[560px] opacity-75 blur-[110px]" style={{ background: "var(--blob-1)" }} />
      <div className="aurora aurora-b -right-48 top-[18%] h-[520px] w-[520px] opacity-65 blur-[120px]" style={{ background: "var(--blob-2)" }} />
      <div className="aurora aurora-c -bottom-56 left-[22%] h-[560px] w-[560px] opacity-60 blur-[130px]" style={{ background: "var(--blob-3)" }} />
      <div className="aurora aurora-a bottom-[10%] -right-24 h-[380px] w-[380px] opacity-50 blur-[120px]" style={{ background: "var(--blob-4)", animationDelay: "-9s" }} />
      <div className="grain absolute inset-0" />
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

"use client";

import { useEffect } from "react";
import { occurrencesOn } from "@/lib/recurrence";
import { formatTime, toISODate, toMinutes } from "@/lib/time";
import { useSettings } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";

const FIRED_KEY = "dayflow:reminders-fired";

function loadFired(today: string): Record<string, true> {
  try {
    const all = JSON.parse(localStorage.getItem(FIRED_KEY) || "{}") as Record<string, true>;
    // keep only today's keys
    return Object.fromEntries(Object.entries(all).filter(([k]) => k.endsWith(today))) as Record<string, true>;
  } catch {
    return {};
  }
}

async function systemNotify(title: string, body: string, tag: string) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" });
      return;
    }
    new Notification(title, { body, tag, icon: "/icons/icon-192.png" });
  } catch {
    /* some browsers throw for page-level notifications; the in-app toast still shows */
  }
}

/**
 * In-app + system reminders. Runs while the app is open (in a tab or as an installed PWA).
 * True background push would need a push server — see README.
 */
export function useReminders(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      const now = new Date();
      const today = toISODate(now);
      const minutesNow = now.getHours() * 60 + now.getMinutes();
      const { tasks } = useTaskStore.getState();
      const { workDays, hour12 } = useSettings.getState();
      const fired = loadFired(today);
      let changed = false;

      for (const occ of occurrencesOn(tasks, today, workDays)) {
        const { task } = occ;
        if (!task.startTime || task.reminderMinutesBefore <= 0 || occ.status === "completed") continue;
        const start = toMinutes(task.startTime);
        const trigger = start - task.reminderMinutesBefore;
        if (minutesNow < trigger || minutesNow > start) continue;
        if (fired[occ.key]) continue;
        fired[occ.key] = true;
        changed = true;
        const when = `${formatTime(task.startTime, hour12)} · in ${Math.max(0, start - minutesNow)} min`;
        toast(
          {
            tone: "reminder",
            title: task.title,
            description: when,
            action: {
              label: "Open",
              onClick: () => useUI.getState().openEditor({ taskId: task.id, occurrenceDate: today }),
            },
          },
          10000,
        );
        void systemNotify(task.title, `Starts ${when}`, occ.key);
      }
      if (changed) {
        try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired)); } catch { /* ignore */ }
      }
    };
    check();
    const id = setInterval(check, 20000);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [enabled]);
}

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { appStorage } from "./adapters/storage";
import { DEFAULT_WORK_DAYS } from "@/lib/recurrence";

export type ThemePreference = "system" | "light" | "dark";

interface SettingsState {
  theme: ThemePreference;
  weekStartsOn: 0 | 1 | 6;
  workDays: number[];
  hour12: boolean;
  setTheme: (t: ThemePreference) => void;
  setWeekStartsOn: (d: 0 | 1 | 6) => void;
  toggleWorkDay: (d: number) => void;
  setHour12: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "system",
      weekStartsOn: 1,
      workDays: DEFAULT_WORK_DAYS,
      hour12: true,
      setTheme: (theme) => set({ theme }),
      setWeekStartsOn: (weekStartsOn) => set({ weekStartsOn }),
      toggleWorkDay: (d) =>
        set((s) => ({
          workDays: s.workDays.includes(d)
            ? s.workDays.filter((x) => x !== d)
            : [...s.workDays, d].sort(),
        })),
      setHour12: (hour12) => set({ hour12 }),
    }),
    { name: "dayflow:settings", version: 1, storage: appStorage, skipHydration: true },
  ),
);

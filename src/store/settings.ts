"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemePreference = "system" | "light" | "dark";

interface SettingsState {
  theme: ThemePreference;
  weekStartsOn: 0 | 1 | 6;
  hour12: boolean;
  setTheme: (t: ThemePreference) => void;
  setWeekStartsOn: (d: 0 | 1 | 6) => void;
  setHour12: (v: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: "system",
      weekStartsOn: 6,
      hour12: true,
      setTheme: (theme) => set({ theme }),
      setWeekStartsOn: (weekStartsOn) => set({ weekStartsOn }),
      setHour12: (hour12) => set({ hour12 }),
    }),
    {
      name: "dayflow:settings",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({ theme: s.theme, weekStartsOn: s.weekStartsOn, hour12: s.hour12 }),
    },
  ),
);

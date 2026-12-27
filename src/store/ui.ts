"use client";

import { create } from "zustand";
import type { TaskInput } from "./data";

export type View = "today" | "tasks" | "dashboard" | "board" | "review" | "team";

export interface FormState {
  open: boolean;
  taskId?: string;
  personal?: boolean;
  defaults?: Partial<TaskInput>;
}

interface UIState {
  selectedDate: string;
  view: View;
  detailId: string | null;
  form: FormState;
  submitId: string | null;
  extensionId: string | null;
  paletteOpen: boolean;
  settingsOpen: boolean;
  notificationsOpen: boolean;
  setSelectedDate: (d: string) => void;
  setView: (v: View) => void;
  openDetail: (id: string | null) => void;
  openForm: (f?: Omit<FormState, "open">) => void;
  closeForm: () => void;
  openSubmit: (id: string | null) => void;
  openExtension: (id: string | null) => void;
  setPaletteOpen: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
  setNotificationsOpen: (v: boolean) => void;
}

export const useUI = create<UIState>()((set) => ({
  selectedDate: "",
  view: "today",
  detailId: null,
  form: { open: false },
  submitId: null,
  extensionId: null,
  paletteOpen: false,
  settingsOpen: false,
  notificationsOpen: false,
  setSelectedDate: (selectedDate) => set({ selectedDate }),
  setView: (view) => set({ view }),
  openDetail: (detailId) => set({ detailId, paletteOpen: false, notificationsOpen: false }),
  openForm: (f) => set({ form: { open: true, ...f }, paletteOpen: false }),
  closeForm: () => set((s) => ({ form: { ...s.form, open: false } })),
  openSubmit: (submitId) => set({ submitId }),
  openExtension: (extensionId) => set({ extensionId }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
}));

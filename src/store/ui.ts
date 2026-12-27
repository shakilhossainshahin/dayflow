"use client";

import { create } from "zustand";
import type { NewTaskInput } from "@/types/task";

export type View = "day" | "week" | "inbox";

export interface EditorState {
  open: boolean;
  taskId?: string;
  /** The day the editor was opened from (matters for recurring occurrences). */
  occurrenceDate?: string;
  defaults?: Partial<NewTaskInput>;
}

interface UIState {
  /** Empty until the client mounts; AppShell sets it to today. */
  selectedDate: string;
  view: View;
  editor: EditorState;
  paletteOpen: boolean;
  settingsOpen: boolean;
  setSelectedDate: (d: string) => void;
  setView: (v: View) => void;
  openEditor: (e?: Omit<EditorState, "open">) => void;
  closeEditor: () => void;
  setPaletteOpen: (v: boolean) => void;
  setSettingsOpen: (v: boolean) => void;
}

export const useUI = create<UIState>()((set) => ({
  selectedDate: "",
  view: "day",
  editor: { open: false },
  paletteOpen: false,
  settingsOpen: false,
  setSelectedDate: (selectedDate) => set({ selectedDate }),
  setView: (view) => set({ view }),
  openEditor: (e) => set({ editor: { open: true, ...e }, paletteOpen: false }),
  closeEditor: () => set((s) => ({ editor: { ...s.editor, open: false } })),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
}));

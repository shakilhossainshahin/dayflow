"use client";

import { useEffect } from "react";
import { addDays, todayISO } from "@/lib/time";
import { useUI } from "@/store/ui";

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export function useHotkeys(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      // ⌘K / Ctrl+K always toggles the palette (and overrides the browser's search shortcut).
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ui.setPaletteOpen(!ui.paletteOpen);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (ui.paletteOpen || ui.editor.open || ui.settingsOpen) return;

      const step = ui.view === "week" ? 7 : 1;
      switch (e.key) {
        case "n": case "N": e.preventDefault(); ui.openEditor({ defaults: { date: ui.selectedDate } }); break;
        case "/": e.preventDefault(); ui.setPaletteOpen(true); break;
        case "t": case "T": ui.setSelectedDate(todayISO()); break;
        case "d": case "D": ui.setView("day"); break;
        case "w": case "W": ui.setView("week"); break;
        case "i": case "I": ui.setView("inbox"); break;
        case ",": ui.setSettingsOpen(true); break;
        case "ArrowLeft": ui.setSelectedDate(addDays(ui.selectedDate, -step)); break;
        case "ArrowRight": ui.setSelectedDate(addDays(ui.selectedDate, step)); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

export const SHORTCUTS: [string, string][] = [
  ["⌘ K / Ctrl K", "Command palette"],
  ["N", "New task"],
  ["T", "Jump to today"],
  ["D / W / I", "Day, Week, Inbox"],
  ["← / →", "Previous / next day"],
  [",", "Settings"],
  ["Esc", "Close"],
];

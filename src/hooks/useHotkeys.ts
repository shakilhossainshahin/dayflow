"use client";

import { useEffect } from "react";
import { addDays, todayISO } from "@/lib/time";
import { useUI } from "@/store/ui";

function isTyping(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export function useHotkeys(enabled: boolean, manager: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ui.setPaletteOpen(!ui.paletteOpen);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (ui.paletteOpen || ui.form.open || ui.settingsOpen || ui.detailId || ui.submitId || ui.extensionId || ui.notificationsOpen) return;
      switch (e.key) {
        case "n": case "N": e.preventDefault(); ui.openForm({ personal: !manager }); break;
        case "/": e.preventDefault(); ui.setPaletteOpen(true); break;
        case "t": case "T": ui.setSelectedDate(todayISO()); ui.setView("today"); break;
        case "m": case "M": ui.setView("tasks"); break;
        case ",": ui.setSettingsOpen(true); break;
        case "ArrowLeft": if (ui.view === "today") ui.setSelectedDate(addDays(ui.selectedDate, -1)); break;
        case "ArrowRight": if (ui.view === "today") ui.setSelectedDate(addDays(ui.selectedDate, 1)); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, manager]);
}

export const SHORTCUTS: [string, string][] = [
  ["⌘ K / Ctrl K", "Search & commands"],
  ["N", "New task"],
  ["T", "Today"],
  ["M", "My tasks"],
  ["← / →", "Previous / next day"],
  [",", "Settings"],
  ["Esc", "Close"],
];

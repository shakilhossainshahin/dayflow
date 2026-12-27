"use client";

import { useEffect } from "react";
import { useSettings } from "@/store/settings";

/** Keeps the `dark` class on <html> in sync with the preference and the OS setting. */
export function useThemeSync(enabled: boolean) {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    if (!enabled) return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mql.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    if (theme !== "system") return;
    mql.addEventListener("change", apply);
    return () => mql.removeEventListener("change", apply);
  }, [theme, enabled]);
}

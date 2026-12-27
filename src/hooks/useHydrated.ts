"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** false during SSR and the first client render, true afterwards. Avoids hydration mismatches. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

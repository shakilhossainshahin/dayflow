"use client";

import { useSyncExternalStore } from "react";

let current = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  const minute = Math.floor(Date.now() / 60000) * 60000;
  if (minute !== current) {
    current = minute;
    listeners.forEach((l) => l());
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) timer = setInterval(tick, 15000);
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) { clearInterval(timer); timer = null; }
  };
}

function getSnapshot() {
  if (!current) current = Math.floor(Date.now() / 60000) * 60000;
  return current;
}

/** Current time (ms, floored to the minute), re-rendering each minute. 0 on the server. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}

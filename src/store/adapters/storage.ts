import { createJSONStorage, type StateStorage } from "zustand/middleware";

/**
 * Persistence boundary. Components never touch storage directly — they only talk to the
 * Zustand stores. To move to Supabase/PostgreSQL later, implement `StateStorage`
 * (getItem/setItem/removeItem, sync or async) against your backend and return it from
 * `getStorageAdapter()`. No component changes are needed.
 */
const memory = new Map<string, string>();

const memoryStorage: StateStorage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

export const localStorageAdapter: StateStorage = {
  getItem: (k) => {
    try { return window.localStorage.getItem(k); } catch { return null; }
  },
  setItem: (k, v) => {
    try { window.localStorage.setItem(k, v); } catch { /* quota / private mode */ }
  },
  removeItem: (k) => {
    try { window.localStorage.removeItem(k); } catch { /* ignore */ }
  },
};

export function getStorageAdapter(): StateStorage {
  if (typeof window === "undefined") return memoryStorage;
  return localStorageAdapter;
}

export const appStorage = createJSONStorage(getStorageAdapter);

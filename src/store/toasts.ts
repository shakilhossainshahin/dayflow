"use client";

import { create } from "zustand";
import { createId } from "@/lib/id";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  tone?: "default" | "reminder" | "error";
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">, ttl?: number) => string;
  dismiss: (id: string) => void;
}

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (t, ttl = 4500) => {
    const id = createId();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
    if (ttl > 0) setTimeout(() => get().dismiss(id), ttl);
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (t: Omit<Toast, "id">, ttl?: number) => useToasts.getState().push(t, ttl);

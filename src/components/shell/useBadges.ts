"use client";

import { useMemo } from "react";
import { isAvailableTo, isMine, isOpen, isOverdue } from "@/lib/taskLogic";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { useMembership } from "@/store/session";
import type { View } from "@/store/ui";

export function useBadges(): Partial<Record<View, { n: number; tone?: "red" | "purple" | "orange" }>> {
  const tasks = useData((s) => s.tasks);
  const subs = useData((s) => s.submissions);
  const exts = useData((s) => s.extensions);
  const m = useMembership();
  const now = useNow();
  return useMemo(() => {
    const uid = m?.user_id ?? "";
    const mine = tasks.filter((t) => isMine(t, uid) && isOpen(t));
    const overdue = mine.filter((t) => isOverdue(t, now)).length;
    const available = tasks.filter((t) => isAvailableTo(t, m?.role_id ?? null)).length;
    const review = subs.filter((s) => s.review_status === "pending").length + exts.filter((e) => e.status === "pending").length;
    return {
      tasks: overdue ? { n: overdue, tone: "red" } : available ? { n: available, tone: "purple" } : mine.length ? { n: mine.length } : undefined,
      review: review ? { n: review, tone: "orange" } : undefined,
    };
  }, [tasks, subs, exts, m, now]);
}

"use client";

import { useMemo } from "react";
import type { Category } from "@/types/task";
import { useTaskStore } from "@/store/tasks";

export function useCategoryMap(): Map<string, Category> {
  const categories = useTaskStore((s) => s.categories);
  return useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
}

export const FALLBACK_CATEGORY: Category = { id: "none", name: "General", color: "#8E8E93" };

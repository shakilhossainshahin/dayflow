import type { Category } from "@/types/task";

export const CATEGORY_COLORS = [
  "#0A84FF", "#30D158", "#FF9F0A", "#BF5AF2", "#FF375F",
  "#64D2FF", "#5E5CE6", "#FFD60A", "#FF453A", "#8E8E93",
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "work", name: "Work", color: "#0A84FF" },
  { id: "personal", name: "Personal", color: "#FF9F0A" },
  { id: "health", name: "Health", color: "#30D158" },
  { id: "focus", name: "Deep Focus", color: "#BF5AF2" },
];

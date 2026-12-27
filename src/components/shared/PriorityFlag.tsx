import { Flag } from "lucide-react";
import type { Priority } from "@/types/task";

const COLORS: Record<Priority, string> = { high: "#FF453A", medium: "#FF9F0A", low: "#8E8E93" };
export const PRIORITY_LABEL: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };

export function PriorityFlag({ priority, size = 12 }: { priority: Priority; size?: number }) {
  if (priority === "low") return null;
  return (
    <Flag
      size={size}
      strokeWidth={2.2}
      aria-label={`${PRIORITY_LABEL[priority]} priority`}
      style={{ color: COLORS[priority], fill: priority === "high" ? COLORS.high : "transparent" }}
    />
  );
}

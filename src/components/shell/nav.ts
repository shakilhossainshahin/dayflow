import { BarChart3, CalendarDays, CheckCheck, KanbanSquare, ListTodo, Users } from "lucide-react";
import type { View } from "@/store/ui";

export interface NavItem { view: View; label: string; icon: typeof CalendarDays; manager?: boolean }

export const NAV: NavItem[] = [
  { view: "today", label: "Today", icon: CalendarDays },
  { view: "tasks", label: "My tasks", icon: ListTodo },
  { view: "dashboard", label: "Dashboard", icon: BarChart3, manager: true },
  { view: "board", label: "All tasks", icon: KanbanSquare, manager: true },
  { view: "review", label: "Review", icon: CheckCheck, manager: true },
  { view: "team", label: "Team", icon: Users },
];

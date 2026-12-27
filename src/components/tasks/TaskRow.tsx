"use client";

import { motion } from "framer-motion";
import { Repeat, User } from "lucide-react";
import type { Role, Task } from "@/types/db";
import { Avatar, Button, DueBadge, RoleChip, StatusPill } from "@/components/shared/bits";
import { PriorityFlag } from "@/components/shared/PriorityFlag";
import { isDone, isOverdue } from "@/lib/taskLogic";
import { useNow } from "@/hooks/useNow";
import { profileName, useData } from "@/store/data";
import { cn } from "@/lib/cn";

export interface RowAction { label: string; onClick: () => void; variant?: "primary" | "secondary" | "danger" }

export function TaskRow({ task, role, action, showAssignee, onOpen }: {
  task: Task; role?: Role | null; action?: RowAction | null; showAssignee?: boolean; onOpen: () => void;
}) {
  const now = useNow();
  const profiles = useData((s) => s.profiles);
  const overdue = now ? isOverdue(task, now) : false;
  return (
    <motion.li layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="list-none">
      <div className={cn("group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-black/[0.035] dark:hover:bg-white/[0.05]", overdue && "bg-ios-red/[0.05]")}>
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: task.is_personal ? "#0A84FF" : role?.color ?? "#8E8E93" }} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className={cn("truncate text-[14.5px] font-semibold", isDone(task) && "text-muted line-through")}>{task.title}</span>
              <PriorityFlag priority={task.priority} />
              {task.parent_id && <Repeat size={12} className="shrink-0 text-muted" aria-label="Repeating" />}
              {task.is_personal && <User size={12} className="shrink-0 text-muted" aria-label="Personal" />}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <StatusPill status={task.status} small />
              {!task.is_personal && <RoleChip role={role} small />}
              <DueBadge due={task.due_at} done={isDone(task) || task.status === "submitted"} small />
              {task.was_late && isDone(task) && <span className="text-[10.5px] font-semibold text-ios-orange">late</span>}
            </span>
          </span>
          {showAssignee && (
            task.assignee_id
              ? <Avatar id={task.assignee_id} name={profileName(profiles, task.assignee_id)} />
              : !task.is_personal && <span className="shrink-0 rounded-full border border-dashed px-2 py-0.5 text-[10.5px] font-medium text-muted hairline">Open</span>
          )}
        </button>
        {action && <Button size="sm" variant={action.variant ?? "primary"} onClick={action.onClick}>{action.label}</Button>}
      </div>
    </motion.li>
  );
}

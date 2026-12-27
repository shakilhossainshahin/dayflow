"use client";

import { Bell, CheckCheck } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { EmptyState } from "@/components/shared/bits";
import { timeAgo } from "@/lib/datetime";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

const DOT: Record<string, string> = {
  "task.overdue": "#FF453A", "task.due_soon": "#FF9F0A", "task.changes_requested": "#FF375F", "task.approved": "#30D158",
  "task.available": "#BF5AF2", "task.assigned": "#0A84FF", "task.submitted": "#FF9F0A", "extension.requested": "#FF9F0A",
};

export function NotificationsPanel() {
  const open = useUI((s) => s.notificationsOpen);
  const ui = useUI();
  const notes = useData((s) => s.notifications);
  const markRead = useData((s) => s.markRead);
  const now = useNow();
  const unread = notes.filter((n) => !n.read_at).length;
  return (
    <Sheet open={open} onClose={() => ui.setNotificationsOpen(false)} title="Notifications">
      <div className="flex flex-col px-3 pb-4">
        {unread > 0 && (
          <button type="button" onClick={() => void markRead()} className="mb-1 flex items-center gap-1.5 self-end rounded-full px-3 py-1 text-[12.5px] font-semibold text-ios-blue hover:bg-ios-blue/10">
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
        {!notes.length && <EmptyState icon={<Bell size={30} strokeWidth={1.5} />} title="No notifications yet" />}
        {notes.map((n) => (
          <button key={n.id} type="button"
            onClick={() => { if (!n.read_at) void markRead([n.id]); if (n.task_id) ui.openDetail(n.task_id); }}
            className={cn("flex items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-black/[0.04] dark:hover:bg-white/[0.06]", !n.read_at && "bg-ios-blue/[0.06]")}>
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: n.read_at ? "transparent" : DOT[n.type] ?? "#0A84FF" }} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold">{n.title}</span>
              {n.body && <span className="block truncate text-[12.5px] text-muted">{n.body}</span>}
            </span>
            <span className="shrink-0 text-[11px] text-muted">{now ? timeAgo(n.created_at, now) : ""}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

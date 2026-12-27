"use client";

import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { todayISO } from "@/lib/time";

export function downloadBackup() {
  const data = useTaskStore.getState().exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dayflow-backup-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast({ title: "Backup downloaded", description: `${data.tasks.length} tasks` }, 2500);
}

export async function importBackup(file: File) {
  try {
    const json = JSON.parse(await file.text());
    const res = useTaskStore.getState().importData(json);
    if (res.ok) toast({ title: "Backup restored", description: `${res.count} tasks imported` });
    else toast({ title: "Import failed", description: res.error, tone: "error" });
  } catch {
    toast({ title: "Import failed", description: "That file isn't valid JSON.", tone: "error" });
  }
}

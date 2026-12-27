"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Button, Field, inputCls } from "@/components/shared/bits";
import { formatDateTime, fromLocalInput, toLocalInput } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { useData } from "@/store/data";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";

export function ExtensionSheet() {
  const id = useUI((s) => s.extensionId);
  const close = () => useUI.getState().openExtension(null);
  const task = useData((s) => s.tasks.find((t) => t.id === id));
  return (
    <Sheet open={!!id && !!task} onClose={close} title="Ask for more time">
      {task && <ExtForm key={task.id} taskId={task.id} onDone={close} />}
    </Sheet>
  );
}

function ExtForm({ taskId, onDone }: { taskId: string; onDone: () => void }) {
  const task = useData((s) => s.tasks.find((t) => t.id === taskId))!;
  const requestExtension = useData((s) => s.requestExtension);
  const hour12 = useSettings((s) => s.hour12);
  const now = useNow();
  const base = task.due_at ? Math.max(Date.parse(task.due_at), now) : now;
  const [due, setDue] = useState(toLocalInput(new Date(base + 86400000).toISOString()));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4 px-5 pb-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const iso = fromLocalInput(due);
        if (!iso) return setError("Pick a new deadline.");
        if (reason.trim().length < 10) return setError("Explain why in at least 10 characters.");
        setBusy(true);
        try {
          await requestExtension(task.id, iso, reason);
          toast({ title: "Request sent", description: "Your manager will approve or decline it." });
          onDone();
        } catch (err) {
          setError(friendlyError(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-[15px] font-semibold">{task.title}</p>
      <p className="text-[13px] text-muted">Current deadline: {task.due_at ? formatDateTime(task.due_at, hour12) : "none"}. Asking early is better than explaining late.</p>
      <Field label="New deadline"><input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={inputCls} /></Field>
      <Field label="Why do you need more time?">
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={inputCls} placeholder="e.g. Waiting on API access from the client since Monday." />
      </Field>
      {error && <p role="alert" className="text-[12.5px] font-medium text-ios-red">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send request"}</Button>
    </form>
  );
}

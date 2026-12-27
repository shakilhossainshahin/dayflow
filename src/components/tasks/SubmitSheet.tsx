"use client";

import { Link2, Paperclip, Plus, TriangleAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Button, Field, inputCls } from "@/components/shared/bits";
import { LATE_REASONS } from "@/types/db";
import { formatDuration } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { useNow } from "@/hooks/useNow";
import { useData } from "@/store/data";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";

export function SubmitSheet() {
  const id = useUI((s) => s.submitId);
  const close = () => useUI.getState().openSubmit(null);
  const task = useData((s) => s.tasks.find((t) => t.id === id));
  return (
    <Sheet open={!!id && !!task} onClose={close} title="Submit task">
      {task && <SubmitForm key={task.id} taskId={task.id} onDone={close} />}
    </Sheet>
  );
}

function SubmitForm({ taskId, onDone }: { taskId: string; onDone: () => void }) {
  const task = useData((s) => s.tasks.find((t) => t.id === taskId))!;
  const submit = useData((s) => s.submit);
  const now = useNow();
  const late = !!task.due_at && now > Date.parse(task.due_at);
  const [note, setNote] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [link, setLink] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const addLink = () => {
    const v = link.trim();
    if (!v) return;
    setLinks((l) => [...l, /^https?:\/\//.test(v) ? v : `https://${v}`]);
    setLink("");
  };

  const go = async () => {
    setError(null);
    if (late && (!category || reason.trim().length < 10)) return setError("Pick a reason and explain the delay in at least 10 characters.");
    if (files.some((f) => f.size > 10 * 1024 * 1024)) return setError("Each file must be under 10 MB.");
    setBusy(true);
    try {
      await submit(task.id, { note, links: link.trim() ? [...links, link.trim()] : links, files, lateCategory: late ? category : undefined, lateReason: late ? reason : undefined });
      toast({ title: task.requires_review ? "Submitted for review" : "Marked done", description: task.title });
      onDone();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void go(); }} className="flex flex-col gap-4 px-5 pb-5">
      <p className="text-[15px] font-semibold">{task.title}</p>
      {late && (
        <div className="flex flex-col gap-3 rounded-2xl border border-ios-red/30 bg-ios-red/[0.06] p-3.5">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ios-red">
            <TriangleAlert size={16} /> {formatDuration((now - Date.parse(task.due_at!)) / 60000)} past the deadline — explain why
          </p>
          <div className="flex flex-wrap gap-1.5">
            {LATE_REASONS.map((r) => (
              <button key={r.value} type="button" onClick={() => setCategory(r.value)} aria-pressed={category === r.value}
                className={cn("rounded-full px-3 py-1.5 text-[12.5px] font-medium transition", category === r.value ? "bg-ios-red text-white" : "bg-white/70 dark:bg-white/10")}>
                {r.label}
              </button>
            ))}
          </div>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={inputCls}
            placeholder="What exactly happened? e.g. “Client sent the final copy at 4 PM, 2 hours after the deadline.”" aria-label="Reason for delay" />
          <p className="text-[11.5px] text-muted">Your manager sees this reason in the accountability report.</p>
        </div>
      )}
      <Field label="What did you do? (optional)">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={inputCls} placeholder="Short summary of the work, anything the reviewer should know" />
      </Field>
      <Field label="Links">
        <div className="flex flex-col gap-1.5">
          {links.map((l, i) => (
            <span key={i} className="flex items-center gap-2 rounded-xl bg-black/[0.04] px-3 py-1.5 text-[13px] dark:bg-white/[0.06]">
              <Link2 size={13} className="text-muted" /><span className="min-w-0 flex-1 truncate">{l}</span>
              <button type="button" aria-label="Remove link" onClick={() => setLinks(links.filter((_, j) => j !== i))}><X size={13} /></button>
            </span>
          ))}
          <div className="flex gap-2">
            <input value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }}
              className={inputCls} placeholder="https://… (Figma, Drive, GitHub PR)" />
            <Button variant="secondary" onClick={addLink} size="sm"><Plus size={14} /></Button>
          </div>
        </div>
      </Field>
      <div>
        <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} />
        <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}><Paperclip size={14} /> Attach files</Button>
        {files.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1">
            {files.map((f, i) => (
              <li key={i} className="flex items-center gap-2 text-[12.5px]">
                <Paperclip size={12} className="text-muted" /><span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-muted">{Math.ceil(f.size / 1024)} KB</span>
                <button type="button" aria-label="Remove file" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={13} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="rounded-xl bg-ios-red/10 px-3 py-2 text-[12.5px] font-medium text-ios-red">{error}</p>}
      <Button type="submit" disabled={busy} variant={late ? "danger" : "primary"}>
        {busy ? "Submitting…" : task.requires_review ? "Submit for review" : "Mark done"}
      </Button>
    </form>
  );
}

"use client";

import { CheckCheck, ExternalLink, FileText, Link2 } from "lucide-react";
import { useState } from "react";
import { lateReasonLabel } from "@/types/db";
import { Avatar, Button, EmptyState, RoleChip, inputCls } from "@/components/shared/bits";
import { ReviewControls } from "@/components/tasks/TaskDetailSheet";
import { formatDateTime, formatDuration } from "@/lib/datetime";
import { friendlyError } from "@/lib/errors";
import { profileName, useData } from "@/store/data";
import { useSettings } from "@/store/settings";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";

export function ReviewView() {
  const d = useData();
  const hour12 = useSettings((s) => s.hour12);
  const openDetail = useUI((s) => s.openDetail);
  const pending = d.submissions.filter((s) => s.review_status === "pending");
  const exts = d.extensions.filter((e) => e.status === "pending");
  const task = (id: string) => d.tasks.find((t) => t.id === id);

  if (!pending.length && !exts.length)
    return <div className="glass mx-auto max-w-3xl rounded-[22px]"><EmptyState icon={<CheckCheck size={34} strokeWidth={1.5} />} title="Nothing to review" body="Submissions and requests for more time land here in real time." /></div>;

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col gap-4 overflow-y-auto pb-nav [&>*]:shrink-0">
      {exts.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">More time requested · {exts.length}</h3>
          {exts.map((e) => <ExtensionCard key={e.id} id={e.id} />)}
        </section>
      )}
      {pending.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Submissions · {pending.length}</h3>
          {pending.map((s) => {
            const t = task(s.task_id);
            return (
              <article key={s.id} className="card rise rounded-[24px] p-4">
                <div className="flex items-center gap-2.5">
                  <Avatar id={s.user_id} name={profileName(d.profiles, s.user_id)} />
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => openDetail(s.task_id)} className="block truncate text-left text-[15px] font-semibold hover:underline">{t?.title ?? "Task"}</button>
                    <p className="text-[12px] text-muted">{profileName(d.profiles, s.user_id)} · {formatDateTime(s.created_at, hour12)}</p>
                  </div>
                  <RoleChip role={d.roles.find((r) => r.id === t?.role_id)} small />
                </div>
                {s.is_late && (
                  <p className="mt-3 rounded-xl bg-ios-red/[0.07] px-3 py-2 text-[13px]">
                    <b className="text-ios-red">Late by {formatDuration(s.late_by_minutes ?? 0)}</b> · {lateReasonLabel(s.late_reason_category)}
                    <span className="block">“{s.late_reason}”</span>
                  </p>
                )}
                {s.note && <p className="mt-3 whitespace-pre-wrap text-[13.5px]">{s.note}</p>}
                {(s.links.length > 0 || s.files.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.links.map((l) => (
                      <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-ios-blue/10 px-2.5 py-1 text-[12px] font-medium text-ios-blue">
                        <Link2 size={12} />{l.replace(/^https?:\/\//, "").slice(0, 40)}<ExternalLink size={11} />
                      </a>
                    ))}
                    {s.files.map((f) => (
                      <button key={f.path} type="button" onClick={async () => { const u = await d.fileUrl(f.path); if (u) window.open(u, "_blank", "noopener"); }}
                        className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2.5 py-1 text-[12px] font-medium dark:bg-white/10"><FileText size={12} />{f.name}</button>
                    ))}
                  </div>
                )}
                <ReviewControls submissionId={s.id} />
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

function ExtensionCard({ id }: { id: string }) {
  const d = useData();
  const hour12 = useSettings((s) => s.hour12);
  const e = d.extensions.find((x) => x.id === id)!;
  const t = d.tasks.find((x) => x.id === e.task_id);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (approve: boolean) => {
    setBusy(true);
    try {
      await d.decideExtension(id, approve, note);
      toast({ title: approve ? "Deadline extended" : "Request declined" }, 2000);
    } catch (err) {
      toast({ title: "Couldn't decide", description: friendlyError(err), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="card rise rounded-[24px] p-4">
      <div className="flex items-center gap-2.5">
        <Avatar id={e.user_id} name={profileName(d.profiles, e.user_id)} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">{t?.title ?? "Task"}</p>
          <p className="text-[12px] text-muted">
            {profileName(d.profiles, e.user_id)} wants {e.current_due_at ? `${formatDateTime(e.current_due_at, hour12)} → ` : ""}<b>{formatDateTime(e.requested_due_at, hour12)}</b>
          </p>
        </div>
      </div>
      <p className="mt-2 text-[13.5px]">“{e.reason}”</p>
      <input value={note} onChange={(ev) => setNote(ev.target.value)} className={inputCls + " mt-3"} placeholder="Note to the member (optional)" />
      <div className="mt-2 flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => void decide(true)}>Approve</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void decide(false)}>Decline</Button>
      </div>
    </article>
  );
}

import { toISODate } from "./time";

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO timestamp → local YYYY-MM-DD */
export function localDate(iso: string): string {
  return toISODate(new Date(iso));
}

/** ISO timestamp → minutes since local midnight */
export function localMinutes(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

/** ISO timestamp → local "HH:mm" */
export function localTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** local date + "HH:mm" (24:00 allowed) → ISO timestamp */
export function isoFromLocal(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
}

/** local date + minutes since midnight → ISO */
export function isoFromMinutes(date: string, minutes: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, 0, minutes).toISOString();
}

/** ISO → value for <input type="datetime-local"> */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${toISODate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function formatDuration(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d}d ${h % 24}h` : `${d}d`;
}

export function formatDateTime(iso: string, hour12 = true): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12,
  });
}

export function formatClock(iso: string, hour12 = true): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12 });
}

/** "Due in 3h", "Due tomorrow 5:00 PM", "Overdue by 2h 10m" */
export function dueLabel(dueIso: string, now: number, hour12 = true): { text: string; tone: "overdue" | "soon" | "normal" } {
  const due = Date.parse(dueIso);
  const diffMin = (due - now) / 60000;
  if (diffMin < 0) return { text: `Overdue by ${formatDuration(-diffMin)}`, tone: "overdue" };
  if (diffMin < 60) return { text: `Due in ${Math.max(1, Math.round(diffMin))}m`, tone: "soon" };
  const today = toISODate(new Date(now));
  const dueDay = localDate(dueIso);
  const tomorrow = toISODate(new Date(now + 86400000));
  if (dueDay === today) return { text: `Due ${formatClock(dueIso, hour12)} (in ${formatDuration(diffMin)})`, tone: diffMin < 180 ? "soon" : "normal" };
  if (dueDay === tomorrow) return { text: `Due tomorrow ${formatClock(dueIso, hour12)}`, tone: "normal" };
  return { text: `Due ${formatDateTime(dueIso, hour12)}`, tone: "normal" };
}

export function timeAgo(iso: string, now: number): string {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

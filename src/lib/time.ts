export const MINUTES_IN_DAY = 24 * 60;
export const SNAP_MINUTES = 15;

const pad = (n: number) => String(n).padStart(2, "0");

/** "HH:mm" -> minutes since midnight. "24:00" -> 1440. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** minutes since midnight -> "HH:mm" (clamped to 00:00..24:00). */
export function fromMinutes(total: number): string {
  const t = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round(total)));
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export function snap(minutes: number, step = SNAP_MINUTES): number {
  return Math.round(minutes / step) * step;
}

export function durationMinutes(start?: string, end?: string): number {
  if (!start || !end) return 0;
  return Math.max(0, toMinutes(end) - toMinutes(start));
}

export function formatDuration(mins: number): string {
  if (mins <= 0) return "0m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** "13:30" -> "1:30 PM" */
export function formatTime(time: string, hour12 = true): string {
  const mins = toMinutes(time);
  if (!hour12) return time === "24:00" ? "24:00" : time;
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return m ? `${h}:${pad(m)} ${suffix}` : `${h} ${suffix}`;
}

export function formatHourLabel(hour: number, hour12 = true): string {
  if (!hour12) return `${pad(hour)}:00`;
  if (hour === 0 || hour === 24) return "12 AM";
  if (hour === 12) return "Noon";
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

/* ---------- dates (local, YYYY-MM-DD) ---------- */

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function dayOfWeek(iso: string): number {
  return parseISODate(iso).getDay();
}

/** First day of the week containing `iso`. weekStartsOn: 0=Sun, 1=Mon, 6=Sat */
export function startOfWeek(iso: string, weekStartsOn: number): string {
  const dow = dayOfWeek(iso);
  const diff = (dow - weekStartsOn + 7) % 7;
  return addDays(iso, -diff);
}

export function weekDates(iso: string, weekStartsOn: number): string[] {
  const start = startOfWeek(iso, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return toISODate(parseISODate(iso)) === iso;
}

export function isValidTime(t: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(t)) return false;
  const [h, m] = t.split(":").map(Number);
  return (h < 24 && m < 60) || (h === 24 && m === 0);
}

export function formatDateLong(iso: string): string {
  return parseISODate(iso).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function formatDateShort(iso: string): string {
  return parseISODate(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function weekdayShort(iso: string): string {
  return parseISODate(iso).toLocaleDateString(undefined, { weekday: "short" });
}

export function relativeDayLabel(iso: string, today: string): string | null {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  if (iso === addDays(today, -1)) return "Yesterday";
  return null;
}

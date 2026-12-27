import type { Priority, Recurrence } from "@/types/db";

export interface Named { id: string; name: string }
import { addDays, dayOfWeek, fromMinutes, isValidISODate } from "./time";

export interface QuickAddResult {
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  priority?: Priority;
  categoryId?: string;
  assigneeId?: string;
  recurrence?: Recurrence;
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DEFAULT_DURATION = 30;

function parseClock(raw: string, meridiem?: string): number | null {
  const m = raw.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (min > 59) return null;
  if (meridiem) {
    if (h < 1 || h > 12) return null;
    const pm = meridiem.toLowerCase().startsWith("p");
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else if (h > 23) return null;
  return h * 60 + min;
}

/**
 * Natural-language quick add, e.g.
 *   "Gym tomorrow 7am 45m #health !high"
 *   "Standup 9:30-9:45 weekdays #work"
 *   "Deep work 2pm-4pm #deep"
 */
export function parseQuickAdd(input: string, baseDate: string, categories: Named[], people: Named[] = []): QuickAddResult {
  let text = ` ${input.trim()} `;
  const result: QuickAddResult = { title: "", date: baseDate };
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = text.match(re);
    if (m) { fn(m); text = text.replace(m[0], " "); }
  };

  // priority
  take(/\s!(high|h|1|medium|med|m|2|low|l|3)(?=\s)/i, (m) => {
    const v = m[1].toLowerCase();
    result.priority = ["high", "h", "1"].includes(v) ? "high" : ["low", "l", "3"].includes(v) ? "low" : "medium";
  });

  // category
  take(/\s#([\p{L}\p{N}_-]+)(?=\s)/u, (m) => {
    const q = m[1].toLowerCase().replace(/[-_]/g, " ");
    const hit =
      categories.find((c) => c.name.toLowerCase() === q) ??
      categories.find((c) => c.name.toLowerCase().startsWith(q)) ??
      categories.find((c) => c.name.toLowerCase().replace(/\s+/g, "").includes(q.replace(/\s+/g, "")));
    if (hit) result.categoryId = hit.id;
  });

  // assignee: @name (first-name / prefix match)
  take(/\s@([\p{L}\p{N}._-]+)(?=\s)/u, (m) => {
    const q = m[1].toLowerCase();
    const hit =
      people.find((p) => p.name.toLowerCase() === q) ??
      people.find((p) => p.name.toLowerCase().split(/\s+/)[0] === q) ??
      people.find((p) => p.name.toLowerCase().startsWith(q));
    if (hit) result.assigneeId = hit.id;
  });

  // recurrence
  take(/\s(every\s+weekday|weekdays)(?=\s)/i, () => { result.recurrence = "weekdays"; });
  take(/\s(every\s*day|daily)(?=\s)/i, () => { result.recurrence = "daily"; });

  // date
  take(/\s(\d{4}-\d{2}-\d{2})(?=\s)/, (m) => { if (isValidISODate(m[1])) result.date = m[1]; });
  take(/\s(today|tonight)(?=\s)/i, () => { result.date = baseDate; });
  take(/\s(tomorrow|tmr|tmrw)(?=\s)/i, () => { result.date = addDays(baseDate, 1); });
  take(/\s(?:on\s+|next\s+)?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)[a-z]*(?=\s)/i, (m) => {
    const idx = WEEKDAYS.findIndex((w) => w.startsWith(m[1].toLowerCase().slice(0, 3)));
    const diff = (idx - dayOfWeek(baseDate) + 7) % 7 || 7;
    result.date = addDays(baseDate, diff);
  });

  // duration
  let duration: number | null = null;
  take(/\s(?:for\s+)?(\d+(?:\.\d+)?)\s*h(?:rs?|ours?)?\s*(\d+)\s*m(?:in(?:s|utes?)?)?(?=\s)/i, (m) => {
    duration = Math.round(Number(m[1]) * 60) + Number(m[2]);
  });
  if (duration === null)
    take(/\s(?:for\s+)?(\d+(?:\.\d+)?)\s*h(?:rs?|ours?)?(?=\s)/i, (m) => { duration = Math.round(Number(m[1]) * 60); });
  if (duration === null)
    take(/\s(?:for\s+)?(\d+)\s*m(?:in(?:s|utes?)?)?(?=\s)/i, (m) => { duration = Number(m[1]); });

  // time range: 9-10am, 9am-10:30am, 14:00-15:30
  let start: number | null = null;
  let end: number | null = null;
  take(/\s(?:at\s+|from\s+)?(\d{1,2}(?::\d{2})?)\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2}(?::\d{2})?)\s*(am|pm)?(?=\s)/i, (m) => {
    const endMer = m[4];
    const startMer = m[2] ?? endMer;
    let s = parseClock(m[1], startMer);
    const e = parseClock(m[3], endMer);
    if (s !== null && e !== null && !m[2] && endMer && s > e) s = parseClock(m[1], endMer === "pm" ? "am" : "pm");
    if (s !== null && e !== null && e > s) { start = s; end = e; }
  });
  if (start === null)
    take(/\s(?:at\s+|@)?(\d{1,2}(?::\d{2})?)\s*(am|pm)(?=\s)/i, (m) => { start = parseClock(m[1], m[2]); });
  if (start === null)
    take(/\s(?:at\s+|@)?(\d{1,2}:\d{2})(?=\s)/i, (m) => { start = parseClock(m[1]); });
  if (start === null)
    take(/\s(?:at|@)\s*(\d{1,2})(?=\s)/i, (m) => { start = parseClock(m[1]); });

  if (start !== null) {
    const s: number = start;
    const e: number = end ?? s + (duration ?? DEFAULT_DURATION);
    result.startTime = fromMinutes(s);
    result.endTime = fromMinutes(Math.min(e, 24 * 60));
  }

  result.title = text.replace(/\s+/g, " ").trim();
  return result;
}

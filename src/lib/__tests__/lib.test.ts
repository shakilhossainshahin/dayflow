import { describe, expect, it } from "vitest";
import type { Task } from "@/types/task";
import { addDays, durationMinutes, formatTime, fromMinutes, isValidISODate, snap, startOfWeek, toMinutes } from "../time";
import { occurrencesOn, occursOn, statusOn } from "../recurrence";
import { findConflicts, layoutLanes } from "../conflicts";
import { parseQuickAdd } from "../quick-add";
import { DEFAULT_CATEGORIES } from "@/store/defaults";

const base: Task = {
  id: "t1", title: "Test", date: "2026-12-28", startTime: "09:00", endTime: "10:00",
  priority: "medium", categoryId: "work", status: "pending", recurrence: { type: "none" },
  reminderMinutesBefore: 0, order: 0, createdAt: "", updatedAt: "",
};

describe("time", () => {
  it("converts minutes", () => {
    expect(toMinutes("13:45")).toBe(825);
    expect(fromMinutes(825)).toBe("13:45");
    expect(fromMinutes(2000)).toBe("24:00");
    expect(snap(52)).toBe(45);
    expect(durationMinutes("09:00", "10:30")).toBe(90);
  });
  it("formats 12h", () => {
    expect(formatTime("00:30")).toBe("12:30 AM");
    expect(formatTime("12:00")).toBe("12 PM");
    expect(formatTime("18:05")).toBe("6:05 PM");
  });
  it("handles dates", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(startOfWeek("2026-12-30", 1)).toBe("2026-12-28"); // Wed -> Mon
    expect(startOfWeek("2026-12-30", 6)).toBe("2026-12-26"); // -> Sat
    expect(isValidISODate("2026-02-30")).toBe(false);
  });
});

describe("recurrence", () => {
  const daily: Task = { ...base, recurrence: { type: "daily", until: "2027-01-02" } };
  const work: Task = { ...base, recurrence: { type: "weekdays" } };
  it("expands series", () => {
    expect(occursOn(daily, "2026-12-27")).toBe(false);
    expect(occursOn(daily, "2027-01-02")).toBe(true);
    expect(occursOn(daily, "2027-01-03")).toBe(false);
    expect(occursOn(work, "2027-01-02")).toBe(false); // Saturday
    expect(occursOn(work, "2027-01-03", [0, 1, 2, 3, 4])).toBe(true); // Sun in a Sun–Thu week
  });
  it("tracks status per day", () => {
    const t: Task = { ...daily, occurrenceStatus: { "2026-12-28": "completed" } };
    expect(statusOn(t, "2026-12-28")).toBe("completed");
    expect(statusOn(t, "2026-12-29")).toBe("pending");
  });
  it("skips deleted days", () => {
    const t: Task = { ...daily, skippedDates: ["2026-12-29"] };
    expect(occurrencesOn([t], "2026-12-29")).toHaveLength(0);
  });
});

describe("conflicts", () => {
  const a = { key: "a", date: "d", status: "pending" as const, task: { ...base, id: "a" } };
  const b = { key: "b", date: "d", status: "pending" as const, task: { ...base, id: "b", startTime: "09:30", endTime: "11:00" } };
  const c = { key: "c", date: "d", status: "pending" as const, task: { ...base, id: "c", startTime: "11:00", endTime: "12:00" } };
  it("finds overlaps but not touching blocks", () => {
    expect([...findConflicts([a, b, c])].sort()).toEqual(["a", "b"]);
  });
  it("lays out lanes", () => {
    const l = layoutLanes([a, b, c]);
    expect(l.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(l.get("b")).toEqual({ lane: 1, lanes: 2 });
    expect(l.get("c")).toEqual({ lane: 0, lanes: 1 });
  });
});

describe("quick add", () => {
  const d = "2026-12-28"; // Monday
  it("parses time, duration, category, priority", () => {
    const r = parseQuickAdd("Gym tomorrow 7am 45m #health !high", d, DEFAULT_CATEGORIES);
    expect(r).toMatchObject({ title: "Gym", date: "2026-12-29", startTime: "07:00", endTime: "07:45", categoryId: "health", priority: "high" });
  });
  it("parses ranges and recurrence", () => {
    const r = parseQuickAdd("Standup 9:30-9:45 weekdays #work", d, DEFAULT_CATEGORIES);
    expect(r).toMatchObject({ title: "Standup", startTime: "09:30", endTime: "09:45", recurrence: "weekdays", categoryId: "work" });
    const p = parseQuickAdd("Deep work 2-4pm #deep", d, DEFAULT_CATEGORIES);
    expect(p).toMatchObject({ title: "Deep work", startTime: "14:00", endTime: "16:00", categoryId: "focus" });
  });
  it("leaves untimed tasks unscheduled and handles weekdays", () => {
    const r = parseQuickAdd("Call the bank friday", d, DEFAULT_CATEGORIES);
    expect(r).toMatchObject({ title: "Call the bank", date: "2027-01-01" });
    expect(r.startTime).toBeUndefined();
  });
});

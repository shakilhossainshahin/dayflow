import { describe, expect, it } from "vitest";
import { addDays, formatTime, fromMinutes, isValidISODate, snap, startOfWeek, toMinutes } from "../time";
import { findConflicts, layoutLanes } from "../conflicts";
import { parseQuickAdd } from "../quick-add";
import { dueLabel, formatDuration, isoFromLocal, localDate, localTime } from "../datetime";
import { isAvailableTo, isMine, isOverdue } from "../taskLogic";
import { friendlyError } from "../errors";
import type { Task } from "@/types/db";

const roles = [{ id: "design", name: "Design" }, { id: "dev", name: "Developer" }];
const people = [{ id: "u1", name: "Rafi Ahmed" }, { id: "u2", name: "Nadia Islam" }];

const task = (p: Partial<Task>): Task => ({
  id: "t", org_id: "o", title: "T", description: null, role_id: null, assignee_id: null, created_by: "admin", is_personal: false,
  priority: "medium", status: "todo", due_at: null, planned_start: null, planned_end: null, requires_review: true, reminder_minutes: 30,
  is_template: false, recurrence: "none", recurrence_until: null, due_time: null, plan_start_time: null, plan_end_time: null,
  parent_id: null, instance_date: null, started_at: null, submitted_at: null, completed_at: null, was_late: false, sort_order: 0,
  created_at: "", updated_at: "", ...p,
});

describe("time", () => {
  it("converts and formats", () => {
    expect(toMinutes("13:45")).toBe(825);
    expect(fromMinutes(2000)).toBe("24:00");
    expect(snap(52)).toBe(45);
    expect(formatTime("00:30")).toBe("12:30 AM");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(startOfWeek("2026-12-30", 6)).toBe("2026-12-26");
    expect(isValidISODate("2026-02-30")).toBe(false);
  });
});

describe("datetime", () => {
  it("round-trips local time", () => {
    const iso = isoFromLocal("2026-12-28", "09:30");
    expect(localDate(iso)).toBe("2026-12-28");
    expect(localTime(iso)).toBe("09:30");
  });
  it("labels deadlines", () => {
    const now = Date.parse(isoFromLocal("2026-12-28", "10:00"));
    expect(dueLabel(isoFromLocal("2026-12-28", "09:00"), now).tone).toBe("overdue");
    expect(dueLabel(isoFromLocal("2026-12-28", "10:20"), now).text).toBe("Due in 20m");
    expect(formatDuration(150)).toBe("2h 30m");
    expect(formatDuration(60 * 26)).toBe("1d 2h");
  });
});

describe("task logic", () => {
  it("knows ownership, availability and overdue", () => {
    expect(isMine(task({ assignee_id: "u1" }), "u1")).toBe(true);
    expect(isMine(task({ is_personal: true, created_by: "u1", assignee_id: "u1" }), "u1")).toBe(true);
    expect(isMine(task({ is_template: true, assignee_id: "u1" }), "u1")).toBe(false);
    expect(isAvailableTo(task({ role_id: "design" }), "design")).toBe(true);
    expect(isAvailableTo(task({ role_id: "design", assignee_id: "u2" }), "design")).toBe(false);
    expect(isOverdue(task({ due_at: "2020-01-01T00:00:00Z" }), Date.now())).toBe(true);
    expect(isOverdue(task({ due_at: "2020-01-01T00:00:00Z", status: "submitted" }), Date.now())).toBe(false);
  });
  it("maps server errors", () => {
    expect(friendlyError({ message: "LATE_REASON_REQUIRED" })).toMatch(/past its deadline/);
  });
});

describe("conflicts", () => {
  const a = { key: "a", startTime: "09:00", endTime: "10:00" };
  const b = { key: "b", startTime: "09:30", endTime: "11:00" };
  const c = { key: "c", startTime: "11:00", endTime: "12:00" };
  it("finds overlaps and lanes", () => {
    expect([...findConflicts([a, b, c])].sort()).toEqual(["a", "b"]);
    expect(layoutLanes([a, b, c]).get("b")).toEqual({ lane: 1, lanes: 2 });
  });
});

describe("quick add", () => {
  const d = "2026-12-28"; // Monday
  it("parses role, person, time and priority", () => {
    const r = parseQuickAdd("Banner design tomorrow 3pm 45m #design @rafi !high", d, roles, people);
    expect(r).toMatchObject({ title: "Banner design", date: "2026-12-29", startTime: "15:00", endTime: "15:45", categoryId: "design", assigneeId: "u1", priority: "high" });
  });
  it("parses ranges, recurrence and weekdays", () => {
    expect(parseQuickAdd("Standup 9:30-9:45 weekdays #dev", d, roles)).toMatchObject({ title: "Standup", startTime: "09:30", endTime: "09:45", recurrence: "weekdays", categoryId: "dev" });
    const r = parseQuickAdd("Call the bank friday", d, roles);
    expect(r).toMatchObject({ title: "Call the bank", date: "2027-01-01" });
    expect(r.startTime).toBeUndefined();
  });
});

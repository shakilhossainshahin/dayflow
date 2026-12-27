import type { Occurrence } from "@/types/task";
import { toMinutes } from "./time";

interface Span { key: string; start: number; end: number }

function spans(list: Occurrence[]): Span[] {
  return list
    .filter((o) => o.task.startTime && o.task.endTime)
    .map((o) => ({ key: o.key, start: toMinutes(o.task.startTime!), end: toMinutes(o.task.endTime!) }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Keys of scheduled occurrences that overlap another one. */
export function findConflicts(list: Occurrence[]): Set<string> {
  const s = spans(list);
  const out = new Set<string>();
  for (let i = 0; i < s.length; i++) {
    for (let j = i + 1; j < s.length && s[j].start < s[i].end; j++) {
      out.add(s[i].key);
      out.add(s[j].key);
    }
  }
  return out;
}

export interface LaneInfo { lane: number; lanes: number }

/** Calendar-style side-by-side layout for overlapping blocks. */
export function layoutLanes(list: Occurrence[]): Map<string, LaneInfo> {
  const s = spans(list);
  const result = new Map<string, LaneInfo>();
  let cluster: { span: Span; lane: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    cluster.forEach((c) => result.set(c.span.key, { lane: c.lane, lanes }));
    cluster = [];
  };
  for (const span of s) {
    if (cluster.length && span.start >= clusterEnd) flush();
    const laneEnds: number[] = [];
    cluster.forEach((c) => { laneEnds[c.lane] = Math.max(laneEnds[c.lane] ?? -1, c.span.end); });
    let lane = laneEnds.findIndex((end) => end <= span.start);
    if (lane === -1) lane = laneEnds.length;
    cluster.push({ span, lane });
    clusterEnd = Math.max(clusterEnd, span.end);
  }
  if (cluster.length) flush();
  return result;
}

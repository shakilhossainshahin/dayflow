import { toMinutes } from "./time";

export interface SpanLike { key: string; startTime?: string; endTime?: string }
interface Span { key: string; start: number; end: number }

function spans(list: SpanLike[]): Span[] {
  return list
    .filter((o) => o.startTime && o.endTime)
    .map((o) => ({ key: o.key, start: toMinutes(o.startTime!), end: toMinutes(o.endTime!) }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

/** Keys of scheduled items that overlap another one. */
export function findConflicts(list: SpanLike[]): Set<string> {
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
export function layoutLanes(list: SpanLike[]): Map<string, LaneInfo> {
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

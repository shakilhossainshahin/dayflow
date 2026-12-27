/** Shared drag-and-drop constants & helpers for the day view. */
export const HOUR_HEIGHT = 64; // px per hour
export const GUTTER = 56; // px for hour labels
export const TIMELINE_ID = "timeline";
export const INBOX_ID = "inbox";

export type DragData =
  | { kind: "block"; taskId: string; date: string }
  | { kind: "inbox"; taskId: string; date: string };

let lastDragEnd = 0;
export const markDragEnd = () => { lastDragEnd = Date.now(); };
/** Swallow the click that some browsers fire right after a drop. */
export const recentlyDragged = () => Date.now() - lastDragEnd < 250;

export const minutesToPx = (m: number) => (m / 60) * HOUR_HEIGHT;
export const pxToMinutes = (px: number) => (px / HOUR_HEIGHT) * 60;

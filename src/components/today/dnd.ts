export const HOUR_HEIGHT = 64;
export const GUTTER = 56;
export const TIMELINE_ID = "timeline";
export const PANEL_ID = "plan-panel";

export type DragData = { kind: "block" | "panel"; taskId: string };

let lastDragEnd = 0;
export const markDragEnd = () => { lastDragEnd = Date.now(); };
export const recentlyDragged = () => Date.now() - lastDragEnd < 250;

export const minutesToPx = (m: number) => (m / 60) * HOUR_HEIGHT;
export const pxToMinutes = (px: number) => (px / HOUR_HEIGHT) * 60;

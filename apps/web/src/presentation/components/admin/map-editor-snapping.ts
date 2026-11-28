/**
 * Placement helpers for the store layout editor. Points are normalized 0-1 map coordinates;
 * distances are compared in map units (x by the map's width, y by its height).
 */

export interface Point {
  x: number;
  y: number;
}

/** Where alignment guides were found: a vertical guide at x and/or a horizontal one at y. */
export interface Guides {
  x?: number;
  y?: number;
}

/**
 * Smart alignment guides: lines the point up with any other point whose x (or y) is within
 * `threshold` map units, independently on each axis.
 */
export function snapToGuides(
  point: Point,
  others: readonly Point[],
  threshold: number,
  mapWidth: number,
  mapHeight: number,
): { point: Point; guides: Guides } {
  let bestX: { value: number; d: number } | null = null;
  let bestY: { value: number; d: number } | null = null;
  for (const o of others) {
    const dx = Math.abs(o.x - point.x) * mapWidth;
    const dy = Math.abs(o.y - point.y) * mapHeight;
    if (dx <= threshold && (!bestX || dx < bestX.d)) bestX = { value: o.x, d: dx };
    if (dy <= threshold && (!bestY || dy < bestY.d)) bestY = { value: o.y, d: dy };
  }
  return {
    point: { x: bestX?.value ?? point.x, y: bestY?.value ?? point.y },
    guides: { x: bestX?.value, y: bestY?.value },
  };
}

/**
 * A line from `start` to `point` within `maxDegrees` of horizontal or vertical comes out exactly
 * horizontal or vertical; a steeper or shallower one is left as drawn.
 */
export function autoStraighten(start: Point, point: Point, mapWidth: number, mapHeight: number, maxDegrees: number): Point {
  const dx = Math.abs(point.x - start.x) * mapWidth;
  const dy = Math.abs(point.y - start.y) * mapHeight;
  if (dx === 0 && dy === 0) return point;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle <= maxDegrees) return { x: point.x, y: start.y };
  if (angle >= 90 - maxDegrees) return { x: start.x, y: point.y };
  return point;
}

/**
 * Where on segment a-b a line from `start` should end: if a line to `candidate` (a point on
 * a-b) would get auto-straightened, the spot on a-b that keeps it exactly horizontal or vertical
 * - when a-b crosses that height or x - else `candidate` itself.
 */
export function straightOntoSegment(
  start: Point,
  candidate: Point,
  a: Point,
  b: Point,
  mapWidth: number,
  mapHeight: number,
  maxDegrees: number,
): Point {
  const straight = autoStraighten(start, candidate, mapWidth, mapHeight, maxDegrees);
  if (straight.x === candidate.x && straight.y === candidate.y) return candidate;
  const horizontal = straight.y === start.y && straight.x === candidate.x;
  const [from, to, target] = horizontal ? [a.y, b.y, start.y] : [a.x, b.x, start.x];
  if (from === to) return candidate;
  const t = (target - from) / (to - from);
  if (t <= 0 || t >= 1) return candidate;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export type AlignMode = "row" | "column" | "distribute";

/**
 * New positions for the selected nodes: "row" puts them all at their average height, "column"
 * at their average x, and "distribute" spaces them evenly between the two outermost ones along
 * whichever axis they spread out more on (the other coordinate stays).
 */
export function alignPositions<T extends Point & { id: string }>(
  items: readonly T[],
  mode: AlignMode,
  mapWidth: number,
  mapHeight: number,
): Array<{ id: string; x: number; y: number }> {
  if (items.length < 2) return [];
  if (mode === "row") {
    const y = items.reduce((sum, p) => sum + p.y, 0) / items.length;
    return items.map((p) => ({ id: p.id, x: p.x, y }));
  }
  if (mode === "column") {
    const x = items.reduce((sum, p) => sum + p.x, 0) / items.length;
    return items.map((p) => ({ id: p.id, x, y: p.y }));
  }
  if (items.length < 3) return items.map((p) => ({ id: p.id, x: p.x, y: p.y }));
  const xs = items.map((p) => p.x);
  const ys = items.map((p) => p.y);
  const spreadX = (Math.max(...xs) - Math.min(...xs)) * mapWidth;
  const spreadY = (Math.max(...ys) - Math.min(...ys)) * mapHeight;
  const axis: "x" | "y" = spreadX >= spreadY ? "x" : "y";
  const sorted = [...items].sort((a, b) => a[axis] - b[axis]);
  const first = sorted[0][axis];
  const step = (sorted[sorted.length - 1][axis] - first) / (sorted.length - 1);
  return sorted.map((p, i) => ({ id: p.id, x: p.x, y: p.y, [axis]: first + step * i }));
}

/** An axis-aligned rectangle in normalized map coordinates: top-left corner and size. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The smallest axis-aligned rectangle holding every point. */
export function boundingRect(points: readonly Point[]): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** The rectangle's four corners, clockwise from the top-left. */
export function rectCorners(rect: Rect): Point[] {
  const { x, y, width, height } = rect;
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/**
 * A rectangle of the given size centered on `center`, kept inside the map, whose sides line up
 * with the nearest side (either side) of any of `others` within `threshold` map units - on each
 * axis on its own - so rectangles stamped one by one sit flush and in a row.
 */
export function placeRectSnapped(
  center: Point,
  size: { width: number; height: number },
  others: readonly Rect[],
  threshold: number,
  mapWidth: number,
  mapHeight: number,
): { rect: Rect; snappedX: boolean; snappedY: boolean } {
  const width = Math.min(size.width, 1);
  const height = Math.min(size.height, 1);
  const clamp = (v: number, span: number) => Math.max(0, Math.min(1 - span, v));
  let x = clamp(center.x - width / 2, width);
  let y = clamp(center.y - height / 2, height);
  // Each of our two sides against each of their two sides: the shift that lines them up.
  const best = (start: number, span: number, edges: number[], scale: number) => {
    let shift: number | null = null;
    for (const edge of edges) {
      for (const side of [start, start + span]) {
        const d = edge - side;
        if (Math.abs(d) * scale <= threshold && (shift === null || Math.abs(d) < Math.abs(shift))) shift = d;
      }
    }
    return shift;
  };
  const shiftX = best(x, width, others.flatMap((o) => [o.x, o.x + o.width]), mapWidth);
  const shiftY = best(y, height, others.flatMap((o) => [o.y, o.y + o.height]), mapHeight);
  if (shiftX !== null) x = clamp(x + shiftX, width);
  if (shiftY !== null) y = clamp(y + shiftY, height);
  return { rect: { x, y, width, height }, snappedX: shiftX !== null, snappedY: shiftY !== null };
}

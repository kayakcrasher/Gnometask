import { walkableLand } from "./world3";
export type LandPoint = { x: number; y: number };
export function clearLandSegment(a: LandPoint, b: LandPoint) {
  if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) return false;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!walkableLand(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t))
      return false;
  }
  return true;
}

const GRID = 64;
const HEURISTIC_WEIGHT = 1.5;
const CELL_CACHE = new Map<string, boolean>();
const EDGE_CACHE = new Map<string, boolean>();

/** A* walking routes around lakes and coastal bays, simplified into long clear legs. */
export function landRoute(
  start: LandPoint,
  target: LandPoint,
): LandPoint[] | null {
  if (!walkableLand(start.x, start.y) || !walkableLand(target.x, target.y))
    return null;
  if (clearLandSegment(start, target)) return [target];
  const grid = GRID;
  const key = (x: number, y: number) => `${x},${y}`;
  const allowed = (x: number, y: number) => {
    const id = key(x, y);
    let open = CELL_CACHE.get(id);
    if (open === undefined) CELL_CACHE.set(id, (open = walkableLand(x * grid, y * grid)));
    return open;
  };
  // Grid edges are re-tested on every tap; the geography is static, so remember them.
  const edgeClear = (ax: number, ay: number, bx: number, by: number) => {
    const id = ax < bx || (ax === bx && ay < by) ? `${ax},${ay},${bx},${by}` : `${bx},${by},${ax},${ay}`;
    let clear = EDGE_CACHE.get(id);
    if (clear === undefined)
      EDGE_CACHE.set(id, (clear = clearLandSegment({ x: ax * grid, y: ay * grid }, { x: bx * grid, y: by * grid })));
    return clear;
  };
  const anchor = (point: LandPoint) => {
    const candidates: LandPoint[] = [];
    const cx = Math.round(point.x / grid),
      cy = Math.round(point.y / grid);
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        if (allowed(cx + dx, cy + dy))
          candidates.push({ x: cx + dx, y: cy + dy });
      }
    return candidates
      .sort(
        (a, b) =>
          Math.hypot(a.x * grid - point.x, a.y * grid - point.y) -
          Math.hypot(b.x * grid - point.x, b.y * grid - point.y),
      )
      .find((p) => clearLandSegment(point, { x: p.x * grid, y: p.y * grid }));
  };
  const first = anchor(start),
    last = anchor(target);
  if (!first || !last) return null;
  type Node = LandPoint & { cost: number; score: number; parent?: Node };
  const open: Node[] = [];
  const costs = new Map<string, number>();
  const push = (node: Node) => {
    let lo = 0,
      hi = open.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (open[mid]!.score > node.score) lo = mid + 1;
      else hi = mid;
    }
    open.splice(lo, 0, node);
  };
  push({
    ...first,
    cost: 0,
    score: Math.hypot(last.x - first.x, last.y - first.y),
  });
  costs.set(key(first.x, first.y), 0);
  while (open.length) {
    const current = open.pop()!;
    if (current.cost > costs.get(key(current.x, current.y))!) continue;
    if (current.x === last.x && current.y === last.y) {
      const points: LandPoint[] = [target];
      for (let node: Node | undefined = current; node; node = node.parent)
        points.push({ x: node.x * grid, y: node.y * grid });
      points.push(start);
      points.reverse();
      // Straighten the grid path into long clear legs. Scan forward from each
      // corner and give up a few cells after line of sight breaks; testing every
      // later point from the far end was quadratic and froze phones on long walks.
      const route: LandPoint[] = [];
      let from = 0;
      while (from < points.length - 1) {
        let best = from + 1;
        for (let k = from + 2; k < points.length; k++) {
          if (clearLandSegment(points[from]!, points[k]!)) best = k;
          else if (k - best > 4) break;
        }
        route.push(points[best]!);
        from = best;
      }
      return route;
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const x = current.x + dx,
          y = current.y + dy;
        if (!allowed(x, y) || !edgeClear(current.x, current.y, x, y)) continue;
        const cost = current.cost + Math.hypot(dx, dy);
        if (cost >= (costs.get(key(x, y)) ?? Infinity)) continue;
        costs.set(key(x, y), cost);
        push({
          x,
          y,
          cost,
          // Slightly greedy (weighted A*): far fewer cells explored around big
          // lakes and bays; the route is straightened afterwards anyway.
          score: cost + HEURISTIC_WEIGHT * Math.hypot(last.x - x, last.y - y),
          parent: current,
        });
      }
  }
  return null;
}

import { seededRandom } from "./carnival.ts";

/**
 * Reindeer Dash: an endless rooftop run. Speed depends only on time, so the server knows the
 * furthest anyone could have run in a given time; obstacles come from the server's seed.
 */

export const REINDEER_DASH = {
  width: 800,
  height: 500,
  groundY: 420,
  /** Pixels per second. */
  startSpeed: 320,
  accel: 14,
  maxSpeed: 760,
  /** One point per this many pixels run. */
  pxPerPoint: 10,
} as const;

const RAMP_S = (REINDEER_DASH.maxSpeed - REINDEER_DASH.startSpeed) / REINDEER_DASH.accel;
const RAMP_PX = REINDEER_DASH.startSpeed * RAMP_S + (REINDEER_DASH.accel * RAMP_S * RAMP_S) / 2;

/** Speed (px/s) after `ms` of running. */
export function dashSpeed(ms: number): number {
  return Math.min(
    REINDEER_DASH.maxSpeed,
    REINDEER_DASH.startSpeed + (REINDEER_DASH.accel * ms) / 1000,
  );
}

/** Distance (px) run after `ms`. */
export function dashDistance(ms: number): number {
  const t = Math.max(0, ms) / 1000;
  if (t <= RAMP_S) return REINDEER_DASH.startSpeed * t + (REINDEER_DASH.accel * t * t) / 2;
  return RAMP_PX + REINDEER_DASH.maxSpeed * (t - RAMP_S);
}

/** Time (ms) at which the run reaches `px`. */
export function dashTimeAt(px: number): number {
  if (px >= RAMP_PX) return (RAMP_S + (px - RAMP_PX) / REINDEER_DASH.maxSpeed) * 1000;
  const { startSpeed: v, accel: a } = REINDEER_DASH;
  return ((-v + Math.sqrt(v * v + 2 * a * px)) / a) * 1000;
}

/** The best score possible after `ms`: never hitting anything. */
export function dashMaxScore(ms: number): number {
  return Math.floor(dashDistance(ms) / REINDEER_DASH.pxPerPoint);
}

/**
 * `chimney`, `snowman` and `tall-chimney` stand on the roof: jump them.
 * A `garland` hangs from above down to `bottom` px over the roof: duck under it.
 */
export type DashObstacleKind = "chimney" | "snowman" | "tall-chimney" | "garland";

export interface DashObstacle {
  /** Distance along the run of the obstacle's left edge. */
  x: number;
  kind: DashObstacleKind;
  w: number;
  /** Height above the roof (ground obstacles) or clearance under it (garlands). */
  h: number;
}

export const DASH_SHAPES: Record<DashObstacleKind, { w: number; h: number }> = {
  chimney: { w: 42, h: 50 },
  snowman: { w: 44, h: 60 },
  "tall-chimney": { w: 38, h: 82 },
  garland: { w: 90, h: 46 },
};

/** Every obstacle up to `untilPx`. Gaps grow with speed, so there's always time to react. */
export function dashObstacles(seed: number, untilPx: number): DashObstacle[] {
  const rand = seededRandom(seed);
  const items: DashObstacle[] = [];
  let x = 900;
  while (x < untilPx) {
    const r = rand();
    const kind: DashObstacleKind =
      x > 3000 && r < 0.18
        ? "garland"
        : x > 1500 && r < 0.38
          ? "tall-chimney"
          : r < 0.7
            ? "chimney"
            : "snowman";
    const shape = DASH_SHAPES[kind];
    items.push({ x, kind, ...shape });
    const speed = dashSpeed(dashTimeAt(x));
    x += shape.w + Math.round(speed * (0.85 + rand() * 0.9));
  }
  return items;
}

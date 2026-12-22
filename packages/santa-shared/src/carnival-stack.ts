import { seededRandom } from "./carnival.ts";

/**
 * Present Stack: a gift slides above the tower; drop it so it lands on the one below. Overhang
 * is sliced off, so the tower narrows. Each drop is followed by a settle pause, which lets the
 * server cap the score by time: nobody can place gifts faster than one per `settleMs`.
 */

export const PRESENT_STACK = {
  width: 800,
  height: 500,
  baseWidth: 240,
  giftHeight: 34,
  points: { place: 10, perfect: 20 },
  /** Landing within this many pixels of the gift below counts as perfect. */
  perfectPx: 6,
  /** Three perfects in a row grow the gift back by this much (up to `baseWidth`). */
  regrowPx: 14,
  regrowStreak: 3,
  /** The tower settles for this long after each drop before the next gift can fall. */
  settleMs: 400,
} as const;

/** Sliding speed (px/s) for the gift at `level` (1 = the first gift dropped). */
export function stackSpeed(level: number): number {
  return Math.min(560, 200 + 16 * level);
}

export interface StackSpawn {
  /** Which side the gift starts from. */
  fromLeft: boolean;
  /** Small per-gift speed change, so no two towers feel the same. */
  jitter: number;
}

/** Where and how fast each gift starts, from the server's seed. */
export function stackSpawns(seed: number, count: number): StackSpawn[] {
  const rand = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    fromLeft: rand() < 0.5,
    jitter: 0.9 + rand() * 0.2,
  }));
}

/** The best score possible after `elapsedMs`: a perfect drop the moment every pause ends. */
export function stackMaxScore(elapsedMs: number): number {
  const drops = Math.floor(Math.max(0, elapsedMs) / PRESENT_STACK.settleMs);
  return drops * PRESENT_STACK.points.perfect;
}

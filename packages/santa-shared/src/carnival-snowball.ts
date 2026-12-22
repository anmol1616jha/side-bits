import { seededRandom } from "./carnival.ts";

/**
 * Snowball Toss: elves pop up in the windows of a snowy house; hit them, not the reindeer.
 * Every pop-up comes from the server's seed, so the server knows the best score possible.
 */

export const SNOWBALL_TOSS = {
  durationMs: 45_000,
  lives: 3,
  windows: 6,
  points: { elf: 10, golden: 30, reindeer: 0 },
  width: 800,
  height: 500,
} as const;

export type PopKind = "elf" | "golden" | "reindeer";

export interface PopUp {
  /** Game time (ms) it starts to rise. */
  at: number;
  window: number;
  kind: PopKind;
  /** How long it stays up. Shorter as the round goes on. */
  upMs: number;
}

/** Rising or sinking takes this long, on top of `upMs`. */
export const POP_MOVE_MS = 150;

/** Every pop-up of one round. Each window shows one thing at a time. */
export function snowballSchedule(seed: number): PopUp[] {
  const rand = seededRandom(seed);
  const freeAt = Array.from({ length: SNOWBALL_TOSS.windows }, () => 0);
  const pops: PopUp[] = [];
  let at = 700;
  while (at < SNOWBALL_TOSS.durationMs) {
    const progress = at / SNOWBALL_TOSS.durationMs;
    const free = freeAt.flatMap((t, w) => (t <= at ? [w] : []));
    if (free.length > 0) {
      const window = free[Math.floor(rand() * free.length)]!;
      const r = rand();
      const kind: PopKind = r < 0.12 ? "golden" : r < 0.32 ? "reindeer" : "elf";
      const upMs = Math.round(1500 - 750 * progress);
      pops.push({ at, window, kind, upMs });
      freeAt[window] = at + upMs + POP_MOVE_MS * 2 + 200;
    }
    at += Math.round(700 - 360 * progress + (rand() - 0.5) * 200);
  }
  return pops;
}

/** The best score possible by `elapsedMs`: every elf that had appeared, hit. */
export function snowballMaxScore(seed: number, elapsedMs: number): number {
  const limit = Math.min(elapsedMs, SNOWBALL_TOSS.durationMs);
  return snowballSchedule(seed)
    .filter((p) => p.at <= limit)
    .reduce((sum, p) => sum + SNOWBALL_TOSS.points[p.kind], 0);
}

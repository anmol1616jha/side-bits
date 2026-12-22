import { z } from "zod";
import { isAtLeast, type EventState } from "./event.ts";

/**
 * The Christmas Carnival: two short games with a shared leaderboard.
 * Everything here is used by both the site and the API, so the rules can't drift apart.
 */

export const CARNIVAL_GAMES = [
  "gift-catch",
  "ornament-match",
  "reindeer-dash",
  "present-stack",
  "snowball-toss",
] as const;
export type CarnivalGame = (typeof CARNIVAL_GAMES)[number];

export const CARNIVAL_GAME_INFO: Record<
  CarnivalGame,
  { title: string; blurb: string; rules: string }
> = {
  "gift-catch": {
    title: "Gift Catch",
    blurb: "Steer the sleigh, catch the presents, dodge the coal. 45 seconds, 3 lives.",
    rules: "Presents are 10 points, golden ones 50. Catching coal costs a life.",
  },
  "ornament-match": {
    title: "Ornament Match",
    blurb: "Find all 8 pairs of ornaments. Be quick, and miss as few as you can.",
    rules: "You start on 5,000. Every second costs 50, and every wrong pair costs 50.",
  },
  "reindeer-dash": {
    title: "Reindeer Dash",
    blurb:
      "Gallop across the rooftops. Jump the chimneys, duck the garlands. One bump ends the run.",
    rules: "Space, ↑ or click to jump. Hold ↓ to duck. It gets faster the further you go.",
  },
  "present-stack": {
    title: "Present Stack",
    blurb:
      "Drop each present onto the tower. Overhang gets sliced off, so aim true. How high can you go?",
    rules:
      "Click or press Space to drop. 10 points a present, 20 for a perfect drop. Three perfects in a row widen it again.",
  },
  "snowball-toss": {
    title: "Snowball Toss",
    blurb: "Elves keep popping up in the windows. Hit them with snowballs. 45 seconds, 3 lives.",
    rules: "Click to throw. Elves are 10 points, golden elves 30. Hitting a reindeer costs a life.",
  },
};

export function isCarnivalGame(value: unknown): value is CarnivalGame {
  return typeof value === "string" && (CARNIVAL_GAMES as readonly string[]).includes(value);
}

/** Games can be played until the public reveal; after that the boards are final. */
export function carnivalOpen(state: EventState): boolean {
  return !isAtLeast(state, "PUBLIC_REVEAL");
}

/** A run must be finished within this long of starting. */
export const CARNIVAL_RUN_TTL_MS = 15 * 60_000;

// ---------------------------------------------------------------- Gift Catch

export const GIFT_CATCH = {
  durationMs: 45_000,
  lives: 3,
  points: { gift: 10, golden: 50, coal: 0 },
  /** Logical playfield; the canvas scales it. */
  width: 800,
  height: 500,
} as const;

export type FallingKind = "gift" | "golden" | "coal";

export interface FallingItem {
  /** Game time (ms) the item appears at the top. */
  at: number;
  kind: FallingKind;
  /** Horizontal centre in playfield units. */
  x: number;
  /** Colour variant for drawing ordinary gifts. */
  tint: number;
}

/** Small seeded PRNG (mulberry32): the server hands out the seed, so both sides know every drop. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every drop of one Gift Catch round. Drops get faster and denser as the round goes on. */
export function giftCatchSchedule(seed: number): FallingItem[] {
  const rand = seededRandom(seed);
  const items: FallingItem[] = [];
  let at = 600;
  while (at < GIFT_CATCH.durationMs) {
    const r = rand();
    const kind: FallingKind = r < 0.12 ? "golden" : r < 0.36 ? "coal" : "gift";
    items.push({
      at,
      kind,
      x: 50 + rand() * (GIFT_CATCH.width - 100),
      tint: Math.floor(rand() * 4),
    });
    const progress = at / GIFT_CATCH.durationMs;
    at += Math.round(820 - 440 * progress + (rand() - 0.5) * 220);
  }
  return items;
}

/** Fall speed in playfield units per second at a given game time. */
export function giftCatchSpeed(gameMs: number): number {
  return 230 + 200 * Math.min(1, gameMs / GIFT_CATCH.durationMs);
}

/**
 * The best score anyone could have by `elapsedMs`: every non-coal drop caught.
 * The server rejects anything above it.
 */
export function giftCatchMaxScore(seed: number, elapsedMs: number): number {
  const limit = Math.min(elapsedMs, GIFT_CATCH.durationMs);
  return giftCatchSchedule(seed)
    .filter((item) => item.at <= limit)
    .reduce((sum, item) => sum + GIFT_CATCH.points[item.kind], 0);
}

// ------------------------------------------------------------ Ornament Match

export const ORNAMENT_MATCH = {
  pairs: 8,
  /** Nobody can clear 16 cards faster than this. */
  minMs: 6_000,
  base: 5_000,
  perSecond: 50,
  perMiss: 50,
  floor: 50,
} as const;

/** Score from time taken (measured by the server) and wrong pairs turned over. */
export function ornamentMatchScore(elapsedMs: number, misses: number): number {
  const seconds = Math.floor(elapsedMs / 1000);
  return Math.max(
    ORNAMENT_MATCH.floor,
    ORNAMENT_MATCH.base - seconds * ORNAMENT_MATCH.perSecond - misses * ORNAMENT_MATCH.perMiss,
  );
}

// ------------------------------------------------------------------ API shapes

export const carnivalFinishSchema = z.object({
  runId: z.string().regex(/^[a-f0-9]{24}$/i, "That game run isn't valid."),
  score: z.number().int().min(0).max(1_000_000),
  misses: z.number().int().min(0).max(10_000).default(0),
});
export type CarnivalFinishInput = z.infer<typeof carnivalFinishSchema>;

export interface CarnivalRunStart {
  runId: string;
  seed: number;
}

export interface CarnivalBoardEntry {
  participantId: string;
  displayName: string;
  avatarId: number | null;
  score: number;
  rank: number;
}

export interface CarnivalBoard {
  entries: CarnivalBoardEntry[];
  /** The signed-in person's best, or null if they haven't played (or are HR). */
  mine: { score: number; rank: number | null } | null;
}

export interface CarnivalBoards {
  open: boolean;
  boards: Record<CarnivalGame, CarnivalBoard>;
}

export interface CarnivalResult {
  score: number;
  best: number;
  improved: boolean;
  /** Null for HR accounts, who play off the board. */
  rank: number | null;
}

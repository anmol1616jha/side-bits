import { describe, expect, it } from "vitest";
import {
  CARNIVAL_GAMES,
  CARNIVAL_GAME_INFO,
  POP_MOVE_MS,
  SNOWBALL_TOSS,
  PRESENT_STACK,
  dashDistance,
  dashMaxScore,
  dashObstacles,
  dashSpeed,
  dashTimeAt,
  snowballMaxScore,
  snowballSchedule,
  stackMaxScore,
  stackSpawns,
  stackSpeed,
} from "../index.ts";

describe("carnival games", () => {
  it("has a title and rules for every game", () => {
    for (const game of CARNIVAL_GAMES) {
      expect(CARNIVAL_GAME_INFO[game].title).toBeTruthy();
      expect(CARNIVAL_GAME_INFO[game].rules).toBeTruthy();
    }
  });
});

describe("Reindeer Dash", () => {
  it("speeds up, then holds its top speed", () => {
    expect(dashSpeed(0)).toBe(320);
    expect(dashSpeed(10_000)).toBeGreaterThan(dashSpeed(5_000));
    expect(dashSpeed(120_000)).toBe(760);
  });

  it("turns distance back into time", () => {
    for (const ms of [0, 1_000, 15_000, 31_000, 90_000]) {
      expect(dashTimeAt(dashDistance(ms))).toBeCloseTo(ms, 3);
    }
    expect(dashMaxScore(10_000)).toBe(Math.floor(dashDistance(10_000) / 10));
  });

  it("is the same for one seed and always leaves time to react", () => {
    const a = dashObstacles(42, 200_000);
    expect(dashObstacles(42, 200_000)).toEqual(a);
    expect(dashObstacles(43, 200_000)).not.toEqual(a);
    for (let i = 1; i < a.length; i += 1) {
      const prev = a[i - 1]!;
      const gap = a[i]!.x - (prev.x + prev.w);
      expect(gap).toBeGreaterThanOrEqual(dashSpeed(dashTimeAt(prev.x)) * 0.85 - 1);
    }
    // Garlands and tall chimneys only once the run has warmed up.
    expect(a.filter((o) => o.kind === "garland").every((o) => o.x > 3000)).toBe(true);
  });
});

describe("Present Stack", () => {
  it("speeds up level by level, to a limit", () => {
    expect(stackSpeed(2)).toBeGreaterThan(stackSpeed(1));
    expect(stackSpeed(500)).toBe(560);
  });

  it("starts each gift the same way for one seed", () => {
    const spawns = stackSpawns(5, 50);
    expect(stackSpawns(5, 50)).toEqual(spawns);
    expect(spawns.every((s) => s.jitter >= 0.9 && s.jitter <= 1.1)).toBe(true);
    expect(new Set(spawns.map((s) => s.fromLeft)).size).toBe(2);
  });

  it("caps the score at a perfect drop after every pause", () => {
    expect(stackMaxScore(0)).toBe(0);
    expect(stackMaxScore(PRESENT_STACK.settleMs * 10)).toBe(10 * PRESENT_STACK.points.perfect);
    expect(stackMaxScore(-5)).toBe(0);
  });
});

describe("Snowball Toss", () => {
  it("shows one thing per window at a time", () => {
    const pops = snowballSchedule(99);
    expect(snowballSchedule(99)).toEqual(pops);
    for (let w = 0; w < SNOWBALL_TOSS.windows; w += 1) {
      const mine = pops.filter((p) => p.window === w);
      for (let i = 1; i < mine.length; i += 1) {
        const prev = mine[i - 1]!;
        expect(mine[i]!.at).toBeGreaterThanOrEqual(prev.at + prev.upMs + POP_MOVE_MS * 2);
      }
    }
    expect(pops.every((p) => p.at < SNOWBALL_TOSS.durationMs)).toBe(true);
  });

  it("caps the score at hitting every elf so far", () => {
    expect(snowballMaxScore(99, 0)).toBe(0);
    const full = snowballMaxScore(99, SNOWBALL_TOSS.durationMs);
    expect(full).toBeGreaterThan(snowballMaxScore(99, 20_000));
    expect(full % 10).toBe(0);
  });
});

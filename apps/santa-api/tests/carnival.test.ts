import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  PRESENT_STACK,
  dashMaxScore,
  giftCatchMaxScore,
  ornamentMatchScore,
  snowballMaxScore,
  stackMaxScore,
} from "@side-bits/santa-shared";
import { CarnivalRun } from "../src/models/carnival.ts";
import { EventConfig } from "../src/models/event-config.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import { app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await resetDb();
  await EventConfig.deleteMany({});
  await updateEventSettings({ stateOverride: "GIFT_SUBMISSION" });
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function start(token: string, game: string) {
  const res = await request(app).post(`/api/carnival/${game}/start`).set(bearer(token));
  expect(res.status).toBe(201);
  return res.body as { runId: string; seed: number };
}

/** Pretends the run started `ms` ago. */
async function age(runId: string, ms: number) {
  await CarnivalRun.updateOne({ _id: runId }, { $set: { startedAt: new Date(Date.now() - ms) } });
}

function finish(token: string, game: string, body: Record<string, unknown>) {
  return request(app).post(`/api/carnival/${game}/finish`).set(bearer(token)).send(body);
}

describe("carnival", () => {
  it("needs a login", async () => {
    expect((await request(app).get("/api/carnival")).status).toBe(401);
  });

  it("accepts a possible Gift Catch score and keeps the best", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "gift-catch");
    await age(run.runId, 46_000);
    const max = giftCatchMaxScore(run.seed, 46_000);

    const first = await finish(token, "gift-catch", { runId: run.runId, score: max - (max % 10) });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ improved: true, rank: 1 });

    const again = await start(token, "gift-catch");
    await age(again.runId, 46_000);
    const worse = await finish(token, "gift-catch", { runId: again.runId, score: 10 });
    expect(worse.body).toMatchObject({ score: 10, improved: false, best: first.body.best });
  });

  it("rejects impossible scores and reused runs", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "gift-catch");
    // Just started: no gift has fallen yet.
    const cheat = await finish(token, "gift-catch", { runId: run.runId, score: 5000 });
    expect(cheat.status).toBe(400);
    const reused = await finish(token, "gift-catch", { runId: run.runId, score: 0 });
    expect(reused.status).toBe(409);
  });

  it("won't score someone else's run", async () => {
    await makeUser("asha@example.com");
    await makeUser("ben@example.com");
    const asha = await login("asha@example.com");
    const ben = await login("ben@example.com");
    const run = await start(asha, "gift-catch");
    expect((await finish(ben, "gift-catch", { runId: run.runId, score: 0 })).status).toBe(409);
  });

  it("times Ornament Match on the server", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const quick = await start(token, "ornament-match");
    expect(
      (await finish(token, "ornament-match", { runId: quick.runId, score: 9999 })).status,
    ).toBe(400);

    const run = await start(token, "ornament-match");
    await age(run.runId, 30_000);
    const res = await finish(token, "ornament-match", { runId: run.runId, score: 9999, misses: 3 });
    expect(res.status).toBe(200);
    expect(res.body.score).toBeLessThanOrEqual(ornamentMatchScore(30_000, 3));
    expect(res.body.score).toBeGreaterThan(ornamentMatchScore(32_000, 3) - 1);
  });

  it("ranks high to low, first to reach a score wins a tie, and leaves HR off the board", async () => {
    await makeUser("asha@example.com");
    await makeUser("ben@example.com");
    await makeUser("cara@example.com");
    await makeUser("hr@example.com", { role: "admin" });
    const play = async (email: string, misses: number) => {
      const token = await login(email);
      const run = await start(token, "ornament-match");
      await age(run.runId, 20_000);
      await finish(token, "ornament-match", { runId: run.runId, score: 0, misses });
      return token;
    };
    const asha = await play("asha@example.com", 5);
    await play("ben@example.com", 0);
    await play("cara@example.com", 5);
    const hr = await play("hr@example.com", 0);

    const board = await request(app).get("/api/carnival").set(bearer(asha));
    expect(board.status).toBe(200);
    expect(board.body.open).toBe(true);
    const entries = board.body.boards["ornament-match"].entries;
    expect(entries.map((e: { displayName: string }) => e.displayName)).toEqual([
      "ben",
      "asha",
      "cara",
    ]);
    expect(board.body.boards["ornament-match"].mine.rank).toBe(2);
    expect(board.body.boards["gift-catch"].entries).toEqual([]);

    const hrView = await request(app).get("/api/carnival").set(bearer(hr));
    expect(hrView.body.boards["ornament-match"].mine.rank).toBeNull();
  });

  it("freezes at the public reveal but still shows the boards", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    await updateEventSettings({ stateOverride: "PUBLIC_REVEAL" });
    expect(
      (await request(app).post("/api/carnival/gift-catch/start").set(bearer(token))).status,
    ).toBe(403);
    const board = await request(app).get("/api/carnival").set(bearer(token));
    expect(board.body.open).toBe(false);
  });

  it("lets only HR remove a score", async () => {
    const person = await makeUser("asha@example.com");
    await makeUser("hr@example.com", { role: "admin" });
    const token = await login("asha@example.com");
    const run = await start(token, "ornament-match");
    await age(run.runId, 20_000);
    await finish(token, "ornament-match", { runId: run.runId, score: 0 });

    const path = `/api/admin/carnival/ornament-match/${person._id.toString()}`;
    expect((await request(app).delete(path).set(bearer(token))).status).toBe(403);
    const hr = await login("hr@example.com");
    expect((await request(app).delete(path).set(bearer(hr))).status).toBe(204);
    const board = await request(app).get("/api/carnival").set(bearer(token));
    expect(board.body.boards["ornament-match"].entries).toEqual([]);
  });

  it("caps Reindeer Dash at the distance anyone could run", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "reindeer-dash");
    await age(run.runId, 20_000);
    const max = dashMaxScore(20_000);
    const ok = await finish(token, "reindeer-dash", { runId: run.runId, score: max - 5 });
    expect(ok.status).toBe(200);
    expect(ok.body.score).toBe(max - 5);

    const cheat = await start(token, "reindeer-dash");
    await age(cheat.runId, 5_000);
    expect((await finish(token, "reindeer-dash", { runId: cheat.runId, score: max })).status).toBe(
      400,
    );
  });

  it("caps Present Stack at one perfect drop per pause", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "present-stack");
    await age(run.runId, 20_000);
    const ok = await finish(token, "present-stack", { runId: run.runId, score: 300 });
    expect(ok.status).toBe(200);
    expect(ok.body.score).toBe(300);

    const quick = await start(token, "present-stack");
    await age(quick.runId, PRESENT_STACK.settleMs * 5);
    expect(
      (
        await finish(token, "present-stack", {
          runId: quick.runId,
          score: stackMaxScore(PRESENT_STACK.settleMs * 5 + 1000) + 20,
        })
      ).status,
    ).toBe(400);

    const odd = await start(token, "present-stack");
    await age(odd.runId, 20_000);
    expect((await finish(token, "present-stack", { runId: odd.runId, score: 25 })).status).toBe(
      400,
    );
  });

  it("caps Snowball Toss at hitting every elf", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "snowball-toss");
    await age(run.runId, 46_000);
    const max = snowballMaxScore(run.seed, 46_000);
    expect((await finish(token, "snowball-toss", { runId: run.runId, score: max })).status).toBe(
      200,
    );

    const cheat = await start(token, "snowball-toss");
    await age(cheat.runId, 46_000);
    const over = snowballMaxScore(cheat.seed, 46_000) + 10;
    expect((await finish(token, "snowball-toss", { runId: cheat.runId, score: over })).status).toBe(
      400,
    );
  });

  it("keeps a separate board for every game", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const run = await start(token, "reindeer-dash");
    await age(run.runId, 10_000);
    await finish(token, "reindeer-dash", { runId: run.runId, score: 100 });
    const board = await request(app).get("/api/carnival").set(bearer(token));
    expect(Object.keys(board.body.boards).sort()).toEqual([
      "gift-catch",
      "ornament-match",
      "present-stack",
      "reindeer-dash",
      "snowball-toss",
    ]);
    expect(board.body.boards["reindeer-dash"].entries).toHaveLength(1);
    expect(board.body.boards["gift-catch"].entries).toEqual([]);
  });

  it("404s unknown games", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    expect(
      (await request(app).post("/api/carnival/snowball/start").set(bearer(token))).status,
    ).toBe(404);
  });
});

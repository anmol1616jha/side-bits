import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Assignment } from "../src/models/assignment.ts";
import { Gift } from "../src/models/gift.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import { app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
let tokens: Record<string, string>;
let ids: Record<string, string>;

async function setState(
  state: "PROFILE_ONBOARDING" | "GIFT_SUBMISSION" | "ADDITIONAL_GIFTS" | "LIVE_REVEAL",
) {
  await updateEventSettings({ stateOverride: state });
}

beforeEach(async () => {
  await resetDb();
  await setState("PROFILE_ONBOARDING");
  tokens = {};
  ids = {};
  for (const name of ["hr", "asha", "ben", "chitra", "dev"]) {
    const user = await makeUser(
      `${name}@example.com`,
      name === "hr" ? { role: "admin", participates: false } : {},
    );
    ids[name] = user._id.toString();
    tokens[name] = await login(`${name}@example.com`);
  }
});

async function draw() {
  const res = await request(app)
    .post("/api/admin/assignments/generate")
    .set(bearer(tokens.hr!))
    .send({ confirm: true });
  expect(res.status).toBe(201);
}

async function recipientOf(name: string): Promise<string> {
  const a = await Assignment.findOne({ santaId: ids[name] });
  return a!.recipientId.toString();
}

describe("assignments", () => {
  it("draws once for everyone in the exchange, HR excluded", async () => {
    await draw();
    const all = await Assignment.find().lean();
    expect(all).toHaveLength(4);
    expect(all.every((a) => !a.santaId.equals(a.recipientId))).toBe(true);
    expect(all.some((a) => a.santaId.toString() === ids.hr)).toBe(false);
    const again = await request(app)
      .post("/api/admin/assignments/generate")
      .set(bearer(tokens.hr!))
      .send({ confirm: true });
    expect(again.status).toBe(409);
  });

  it("keeps the envelope sealed until assignment time, then shows only your own match", async () => {
    await draw();
    const sealed = await request(app).get("/api/assignments/me").set(bearer(tokens.asha!));
    expect(sealed.body.status).toBe("sealed");
    expect(sealed.body.recipient).toBeNull();

    await setState("GIFT_SUBMISSION");
    const ready = await request(app).get("/api/assignments/me").set(bearer(tokens.asha!));
    expect(ready.body.status).toBe("ready");
    expect(ready.body.recipient.id).toBe(await recipientOf("asha"));
    expect(JSON.stringify(ready.body)).not.toContain("@example.com");
  });

  it("never exposes the mapping to HR's routine views", async () => {
    await draw();
    const summary = await request(app).get("/api/admin/assignments").set(bearer(tokens.hr!));
    const santas = await request(app).get("/api/admin/santas").set(bearer(tokens.hr!));
    // No times anywhere: they could be matched against gift times.
    expect(Object.keys(santas.body[0]).sort()).toEqual([
      "displayName",
      "email",
      "mainGiftWrapped",
      "opened",
      "santaId",
    ]);
    for (const body of [summary.body, santas.body]) {
      expect(JSON.stringify(body)).not.toMatch(/recipient/i);
    }
    expect(santas.body).toHaveLength(4);
  });

  it("can only be undone before anyone uses it", async () => {
    await draw();
    await setState("GIFT_SUBMISSION");
    await request(app).post("/api/assignments/me/open").set(bearer(tokens.asha!)).expect(200);
    const undo = await request(app)
      .delete("/api/admin/assignments")
      .set(bearer(tokens.hr!))
      .send({ confirm: true });
    expect(undo.status).toBe(409);
  });
});

describe("main gift", () => {
  it("goes to the assigned match, stays unique, and can be edited until the reveal", async () => {
    await draw();
    await setState("GIFT_SUBMISSION");
    const first = await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens.asha!))
      .send({ url: "youtube.com/watch?v=1", message: "Enjoy!" });
    expect(first.status).toBe(200);
    expect(first.body.url).toBe("https://youtube.com/watch?v=1");
    await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens.asha!))
      .send({ url: "https://example.com/2", message: "Better one" })
      .expect(200);
    const mains = await Gift.find({ senderId: ids.asha, kind: "main" });
    expect(mains).toHaveLength(1);
    expect(mains[0]!.recipientId.toString()).toBe(await recipientOf("asha"));
    expect(mains[0]!.message).toBe("Better one");

    await setState("LIVE_REVEAL");
    const late = await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens.asha!))
      .send({ url: "https://example.com/3", message: "Late" });
    expect(late.status).toBe(403);
  });

  it("rejects unsafe links and over-long messages", async () => {
    await draw();
    await setState("GIFT_SUBMISSION");
    await updateEventSettings({ messageCharacterLimit: 50 });
    const bad = await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens.asha!))
      .send({ url: "javascript:alert(1)", message: "x" });
    expect(bad.status).toBe(400);
    const long = await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens.asha!))
      .send({ url: "https://example.com", message: "x".repeat(51) });
    expect(long.status).toBe(400);
  });
});

describe("additional gifts", () => {
  it("only open in their window, never to yourself", async () => {
    await draw();
    await setState("GIFT_SUBMISSION");
    const early = await request(app)
      .post("/api/gifts/additional")
      .set(bearer(tokens.asha!))
      .send({ recipientId: ids.ben, url: "https://example.com", message: "Hi" });
    expect(early.status).toBe(403);
    await setState("ADDITIONAL_GIFTS");
    const self = await request(app)
      .post("/api/gifts/additional")
      .set(bearer(tokens.asha!))
      .send({ recipientId: ids.asha, url: "https://example.com", message: "Hi" });
    expect(self.status).toBe(400);
    const ok = await request(app)
      .post("/api/gifts/additional")
      .set(bearer(tokens.asha!))
      .send({ recipientId: ids.ben, url: "https://example.com", message: "Hi" });
    expect(ok.status).toBe(201);
    const del = await request(app)
      .delete(`/api/gifts/additional/${ok.body.id}`)
      .set(bearer(tokens.ben!));
    expect(del.status).toBe(404); // only the sender can take a gift back
  });

  it("piles show boxes without senders, and HR review shows content without names", async () => {
    await draw();
    await setState("ADDITIONAL_GIFTS");
    for (const sender of ["asha", "chitra", "dev"]) {
      await request(app)
        .post("/api/gifts/additional")
        .set(bearer(tokens[sender]!))
        .send({ recipientId: ids.ben, url: "https://example.com", message: `From ${sender}` })
        .expect(201);
    }
    const piles = await request(app).get("/api/gift-piles").set(bearer(tokens.asha!));
    expect(piles.body[ids.ben!]).toBe(3);
    expect(JSON.stringify(piles.body)).not.toContain(ids.asha!);

    const review = await request(app).get("/api/admin/gifts/review").set(bearer(tokens.hr!));
    expect(review.body).toHaveLength(3);
    expect(Object.keys(review.body[0]).sort()).toEqual([
      "flagNote",
      "id",
      "kind",
      "message",
      "photo",
      "url",
    ]);
    const json = JSON.stringify(review.body);
    for (const name of ["asha", "ben", "chitra", "dev"]) expect(json).not.toContain(ids[name]!);

    // HR flags one; only its sender sees the note.
    await request(app)
      .post(`/api/admin/gifts/${review.body[0].id}/flag`)
      .set(bearer(tokens.hr!))
      .send({})
      .expect(204);
    const flagged = await Gift.findById(review.body[0].id);
    const senderName = ["asha", "chitra", "dev"].find(
      (n) => ids[n] === flagged!.senderId.toString(),
    )!;
    const studio = await request(app).get("/api/gifts/studio").set(bearer(tokens[senderName]!));
    expect(studio.body.additionalGifts[0].flagNote).toBeTruthy();
  });

  it("blocks participants from HR gift routes", async () => {
    expect(
      (await request(app).get("/api/admin/gifts/review").set(bearer(tokens.asha!))).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/admin/assignments/generate")
          .set(bearer(tokens.asha!))
          .send({ confirm: true })
      ).status,
    ).toBe(403);
  });
});

import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_PHOTO_GIFTS, type EventState } from "@side-bits/santa-shared";
import { Assignment } from "../src/models/assignment.ts";
import { Gift } from "../src/models/gift.ts";
import { GiftPhoto } from "../src/models/gift-photo.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import { PNG_DATA_URL, app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
let tokens: Record<string, string>;
let ids: Record<string, string>;
const setState = (state: EventState) => updateEventSettings({ stateOverride: state });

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
  await request(app)
    .post("/api/admin/assignments/generate")
    .set(bearer(tokens.hr!))
    .send({ confirm: true })
    .expect(201);
});

async function recipientOf(name: string): Promise<string> {
  return (await Assignment.findOne({ santaId: ids[name] }))!.recipientId.toString();
}
const nameOf = (id: string) => Object.keys(ids).find((k) => ids[k] === id)!;

async function photoMain(name: string, body: Record<string, unknown> = { photo: PNG_DATA_URL }) {
  return request(app)
    .put("/api/gifts/main")
    .set(bearer(tokens[name]!))
    .send({ message: "For you", ...body });
}

describe("photo gifts", () => {
  it("saves a photo main gift, and still accepts links as before", async () => {
    await setState("GIFT_SUBMISSION");
    const res = await photoMain("asha");
    expect(res.status).toBe(200);
    expect(res.body.photo).toBe(true);
    expect(res.body.url).toBe("");
    const link = await photoMain("ben", { url: "youtube.com/watch?v=x" });
    expect(link.status).toBe(200);
    expect(link.body.photo).toBe(false);
  });

  it("refuses a link and a photo together, or neither", async () => {
    await setState("GIFT_SUBMISSION");
    expect((await photoMain("asha", { photo: PNG_DATA_URL, url: "example.com" })).status).toBe(400);
    expect((await photoMain("asha", {})).status).toBe(400);
    expect((await photoMain("asha", { keepPhoto: true })).status).toBe(400);
  });

  it("rejects bytes that aren't an image", async () => {
    await setState("GIFT_SUBMISSION");
    const fake = `data:image/png;base64,${Buffer.from("not an image at all").toString("base64")}`;
    expect((await photoMain("asha", { photo: fake })).status).toBe(400);
    expect(await GiftPhoto.countDocuments()).toBe(0);
  });

  it("replaces, keeps and drops the main gift's photo", async () => {
    await setState("GIFT_SUBMISSION");
    await photoMain("asha");
    const first = (await Gift.findOne({ senderId: ids.asha }))!.photoId!;
    const kept = await photoMain("asha", { keepPhoto: true, message: "New words" });
    expect(kept.body.photo).toBe(true);
    expect((await Gift.findOne({ senderId: ids.asha }))!.photoId!.equals(first)).toBe(true);

    await photoMain("asha");
    expect(await GiftPhoto.countDocuments()).toBe(1);
    expect(await GiftPhoto.exists({ _id: first })).toBeNull();

    await photoMain("asha", { url: "example.com" });
    expect(await GiftPhoto.countDocuments()).toBe(0);
  });

  it("shows the photo to sender and HR, the recipient from the public reveal, all on the memory wall", async () => {
    await setState("GIFT_SUBMISSION");
    const gift = await photoMain("asha");
    const path = `/api/gifts/${gift.body.id}/photo`;
    const recipient = nameOf(await recipientOf("asha"));
    const other = ["ben", "chitra", "dev"].find((n) => n !== recipient)!;
    const status = async (name: string) =>
      (await request(app).get(path).set(bearer(tokens[name]!))).status;

    expect(await status("asha")).toBe(200);
    expect(await status("hr")).toBe(200);
    expect(await status(recipient)).toBe(404);
    expect(await status(other)).toBe(404);
    expect((await request(app).get(path)).status).toBe(401);

    await setState("PUBLIC_REVEAL");
    expect(await status(recipient)).toBe(200);
    expect(await status(other)).toBe(404);

    await setState("MEMORY_READ_ONLY");
    expect(await status(other)).toBe(200);
    const image = await request(app).get(path).set(bearer(tokens.asha!));
    expect(image.headers["content-type"]).toBe("image/png");
  });

  it("sends and takes back extra photo gifts, capped per person", async () => {
    await setState("ADDITIONAL_GIFTS");
    const send = () =>
      request(app)
        .post("/api/gifts/additional")
        .set(bearer(tokens.asha!))
        .send({ recipientId: ids.ben, photo: PNG_DATA_URL, message: "Hi" });
    const first = await send();
    expect(first.status).toBe(201);
    expect(first.body.photo).toBe(true);
    for (let i = 1; i < MAX_PHOTO_GIFTS; i++) expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(400);
    // Links are never capped by this.
    const link = await request(app)
      .post("/api/gifts/additional")
      .set(bearer(tokens.asha!))
      .send({ recipientId: ids.ben, url: "example.com", message: "Hi" });
    expect(link.status).toBe(201);

    await request(app)
      .delete(`/api/gifts/additional/${first.body.id}`)
      .set(bearer(tokens.asha!))
      .expect(204);
    expect(await GiftPhoto.countDocuments()).toBe(MAX_PHOTO_GIFTS - 1);
    expect((await send()).status).toBe(201);
  });

  it("lets HR see photo gifts in review and remove a photo, telling only the sender", async () => {
    await setState("GIFT_SUBMISSION");
    const gift = await photoMain("asha");
    const review = await request(app).get("/api/admin/gifts/review").set(bearer(tokens.hr!));
    expect(review.body[0].photo).toBe(true);

    expect(
      (
        await request(app)
          .delete(`/api/admin/gifts/${gift.body.id}/photo`)
          .set(bearer(tokens.asha!))
      ).status,
    ).toBe(403);
    await request(app)
      .delete(`/api/admin/gifts/${gift.body.id}/photo`)
      .set(bearer(tokens.hr!))
      .send({})
      .expect(204);
    expect(await GiftPhoto.countDocuments()).toBe(0);

    const studio = await request(app).get("/api/gifts/studio").set(bearer(tokens.asha!));
    expect(studio.body.mainGift.photo).toBe(false);
    expect(studio.body.mainGift.flagNote).toMatch(/removed the photo/);
    // Nothing to keep any more: the sender must add a new photo or a link.
    expect((await photoMain("asha", { keepPhoto: true })).status).toBe(400);
    expect((await photoMain("asha")).status).toBe(200);
  });

  it("puts photo gifts on the reveal stage without a link preview", async () => {
    await setState("GIFT_SUBMISSION");
    const gift = await photoMain("asha");
    await setState("LIVE_REVEAL");
    await Gift.updateOne({ _id: gift.body.id }, { $set: { giftRevealedAt: new Date() } });
    const preview = await request(app)
      .get(`/api/admin/reveal/gifts/${gift.body.id}/preview`)
      .set(bearer(tokens.hr!));
    expect(preview.status).toBe(404);
    await setState("PUBLIC_REVEAL");
    const recipient = nameOf(await recipientOf("asha"));
    const received = await request(app).get("/api/gifts/received").set(bearer(tokens[recipient]!));
    expect(received.body.groups[0].gifts[0].photo).toBe(true);
  });
});

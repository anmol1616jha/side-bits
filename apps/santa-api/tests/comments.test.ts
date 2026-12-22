import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuditLog } from "../src/models/audit-log.ts";
import { EventConfig } from "../src/models/event-config.ts";
import { Participant } from "../src/models/participant.ts";
import { PhotoComment } from "../src/models/photo-comment.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import { PNG_DATA_URL, app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await resetDb();
  await EventConfig.deleteMany({});
  await updateEventSettings({ stateOverride: "GIFT_SUBMISSION" });
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function uploadPhoto(token: string): Promise<string> {
  const res = await request(app)
    .post("/api/me/photos")
    .set(bearer(token))
    .send({ dataUrl: PNG_DATA_URL });
  expect(res.status).toBe(201);
  return res.body.photoIds.at(-1) as string;
}

function comment(token: string, photoId: string, text: string) {
  return request(app).post(`/api/photos/${photoId}/comments`).set(bearer(token)).send({ text });
}

function readComments(token: string, personId: string) {
  return request(app).get(`/api/participants/${personId}/comments`).set(bearer(token));
}

/** Asha owns a photo; Ben is a colleague; Hari is HR. */
async function setup() {
  const asha = await makeUser("asha@example.com");
  await makeUser("ben@example.com");
  await makeUser("hari@example.com", { role: "admin", participates: false });
  const tokens = {
    asha: await login("asha@example.com"),
    ben: await login("ben@example.com"),
    hari: await login("hari@example.com"),
  };
  const photoId = await uploadPhoto(tokens.asha);
  return { ashaId: asha._id.toString(), photoId, tokens };
}

describe("photo comments", () => {
  it("needs a login", async () => {
    const { ashaId } = await setup();
    expect((await request(app).get(`/api/participants/${ashaId}/comments`)).status).toBe(401);
  });

  it("lets colleagues and the owner comment, and everyone read", async () => {
    const { ashaId, photoId, tokens } = await setup();
    expect((await comment(tokens.ben, photoId, "  Love this one!  ")).status).toBe(201);
    expect((await comment(tokens.asha, photoId, "Thanks Ben")).status).toBe(201);

    for (const token of [tokens.asha, tokens.ben, tokens.hari]) {
      const res = await readComments(token, ashaId);
      expect(res.status).toBe(200);
      expect(res.body.byPhoto[photoId].map((c: { text: string }) => c.text)).toEqual([
        "Love this one!",
        "Thanks Ben",
      ]);
    }
    const asBen = await readComments(tokens.ben, ashaId);
    expect(asBen.body).toMatchObject({ open: true, canComment: true, canModerate: false });
    expect(asBen.body.byPhoto[photoId].map((c: { mine: boolean }) => c.mine)).toEqual([
      true,
      false,
    ]);
  });

  it("keeps comments to 400 characters", async () => {
    const { photoId, tokens } = await setup();
    expect((await comment(tokens.ben, photoId, "a".repeat(400))).status).toBe(201);
    expect((await comment(tokens.ben, photoId, "a".repeat(401))).status).toBe(400);
    expect((await comment(tokens.ben, photoId, "   ")).status).toBe(400);
  });

  it("lets only the author edit or delete a comment", async () => {
    const { ashaId, photoId, tokens } = await setup();
    const { body: posted } = await comment(tokens.ben, photoId, "Nice");

    const notMine = await request(app)
      .patch(`/api/comments/${posted.id}`)
      .set(bearer(tokens.asha))
      .send({ text: "Hacked" });
    expect(notMine.status).toBe(404);
    expect(
      (await request(app).delete(`/api/comments/${posted.id}`).set(bearer(tokens.asha))).status,
    ).toBe(404);

    const edited = await request(app)
      .patch(`/api/comments/${posted.id}`)
      .set(bearer(tokens.ben))
      .send({ text: "Very nice" });
    expect(edited.status).toBe(200);
    expect(edited.body.text).toBe("Very nice");
    expect(edited.body.editedAt).not.toBeNull();

    expect(
      (await request(app).delete(`/api/comments/${posted.id}`).set(bearer(tokens.ben))).status,
    ).toBe(204);
    expect((await readComments(tokens.asha, ashaId)).body.byPhoto[photoId]).toEqual([]);
  });

  it("doesn't let HR comment, but lets HR remove any comment", async () => {
    const { ashaId, photoId, tokens } = await setup();
    expect((await comment(tokens.hari, photoId, "Hello")).status).toBe(403);
    const hr = await readComments(tokens.hari, ashaId);
    expect(hr.body).toMatchObject({ canComment: false, canModerate: true });

    const { body: posted } = await comment(tokens.ben, photoId, "Oops");
    // Participants can't use the HR route.
    expect(
      (await request(app).delete(`/api/admin/comments/${posted.id}`).set(bearer(tokens.asha)))
        .status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/admin/comments/${posted.id}`).set(bearer(tokens.hari)))
        .status,
    ).toBe(204);
    expect(await PhotoComment.countDocuments()).toBe(0);
    expect(await AuditLog.exists({ action: "comment.removed" })).toBeTruthy();
  });

  it("removes a photo's comments when the photo is removed", async () => {
    const { photoId, tokens } = await setup();
    const otherPhoto = await uploadPhoto(tokens.asha);
    await comment(tokens.ben, photoId, "On the first");
    await comment(tokens.ben, otherPhoto, "On the second");

    const removed = await request(app).delete(`/api/me/photos/${photoId}`).set(bearer(tokens.asha));
    expect(removed.status).toBe(200);
    expect((await PhotoComment.find().lean()).map((c) => c.text)).toEqual(["On the second"]);
    expect((await comment(tokens.ben, photoId, "Too late")).status).toBe(404);
  });

  it("hides comments by switched-off accounts without deleting them", async () => {
    const { ashaId, photoId, tokens } = await setup();
    await comment(tokens.ben, photoId, "Hi");
    await Participant.updateOne({ email: "ben@example.com" }, { active: false });
    expect((await readComments(tokens.asha, ashaId)).body.byPhoto[photoId]).toEqual([]);
    expect(await PhotoComment.countDocuments()).toBe(1);
  });

  it("stays open through the reveal and freezes in memory mode", async () => {
    const { ashaId, photoId, tokens } = await setup();
    await updateEventSettings({ stateOverride: "PUBLIC_REVEAL" });
    const { body: posted } = await comment(tokens.ben, photoId, "Merry Christmas");
    expect(posted.id).toBeTruthy();

    await updateEventSettings({ stateOverride: "MEMORY_READ_ONLY" });
    expect((await comment(tokens.ben, photoId, "Late")).status).toBe(403);
    expect(
      (await request(app).delete(`/api/comments/${posted.id}`).set(bearer(tokens.ben))).status,
    ).toBe(403);
    const read = await readComments(tokens.ben, ashaId);
    expect(read.body).toMatchObject({ open: false, canComment: false });
    expect(read.body.byPhoto[photoId]).toHaveLength(1);
  });

  it("is closed before the directory opens", async () => {
    const { ashaId, photoId, tokens } = await setup();
    await updateEventSettings({ stateOverride: "SETUP" });
    expect((await readComments(tokens.ben, ashaId)).status).toBe(403);
    expect((await comment(tokens.ben, photoId, "Early")).status).toBe(403);
  });
});

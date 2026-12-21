import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { EventConfig } from "../src/models/event-config.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import {
  app,
  login,
  makeUser,
  PASSWORD,
  PNG_DATA_URL,
  resetDb,
  startDb,
  stopDb,
} from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(async () => {
  await resetDb();
  // Pin the event in the profile phase so tests don't depend on today's date.
  await EventConfig.deleteMany({});
  await updateEventSettings({ stateOverride: "PROFILE_ONBOARDING" });
});

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("auth", () => {
  it("logs in with the right password, case-insensitively", async () => {
    await makeUser("asha@example.com");
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: " Asha@Example.com ", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.me.email).toBe("asha@example.com");
  });

  it("gives the same error for a wrong password and an unknown email", async () => {
    await makeUser("asha@example.com");
    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: "nope" });
    const unknown = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "nope" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error).toBe(unknown.body.error);
  });

  it("rejects inactive accounts and missing tokens", async () => {
    await makeUser("off@example.com", { active: false });
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "off@example.com", password: PASSWORD });
    expect(res.status).toBe(403);
    expect((await request(app).get("/api/me")).status).toBe(401);
  });

  it("logout ends the session", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    expect((await request(app).post("/api/auth/logout").set(bearer(token))).status).toBe(204);
    expect((await request(app).get("/api/me").set(bearer(token))).status).toBe(401);
  });
});

describe("profiles and privacy", () => {
  it("never shows emails in the directory", async () => {
    await makeUser("asha@example.com");
    await makeUser("ben@example.com");
    const token = await login("asha@example.com");
    const res = await request(app).get("/api/participants").set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toContain("@example.com");
  });

  it("hides the directory before the profile phase, except from HR", async () => {
    await makeUser("asha@example.com");
    await makeUser("hr@example.com", { role: "admin" });
    await updateEventSettings({ stateOverride: "SETUP" });
    expect(
      (
        await request(app)
          .get("/api/participants")
          .set(bearer(await login("asha@example.com")))
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get("/api/participants")
          .set(bearer(await login("hr@example.com")))
      ).status,
    ).toBe(200);
  });

  it("saves a profile and marks it complete with two photos", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const profile = {
      displayName: "Asha",
      description: "Tea first, then everything else.",
      avatarId: 3,
      prompts: {
        interests: "Trekking",
        comfortMovie: "",
        comfortSong: "",
        comfortFood: "",
        unknownFact: "",
      },
    };
    const saved = await request(app).put("/api/me/profile").set(bearer(token)).send(profile);
    expect(saved.status).toBe(200);
    expect(saved.body.profileComplete).toBe(false);

    await request(app)
      .post("/api/me/photos")
      .set(bearer(token))
      .send({ dataUrl: PNG_DATA_URL })
      .expect(201);
    const second = await request(app)
      .post("/api/me/photos")
      .set(bearer(token))
      .send({ dataUrl: PNG_DATA_URL });
    expect(second.body.profileComplete).toBe(true);

    const photoId = second.body.photoIds[0];
    const photo = await request(app).get(`/api/photos/${photoId}`).set(bearer(token));
    expect(photo.status).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");
    expect((await request(app).get(`/api/photos/${photoId}`)).status).toBe(401);
  });

  it("rejects a file that only claims to be an image", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    const fake = `data:image/png;base64,${Buffer.from("<script>alert(1)</script>").toString("base64")}`;
    const res = await request(app)
      .post("/api/me/photos")
      .set(bearer(token))
      .send({ dataUrl: fake });
    expect(res.status).toBe(400);
  });

  it("locks profiles once the reveal starts", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    const res = await request(app)
      .put("/api/me/profile")
      .set(bearer(token))
      .send({
        displayName: "A",
        description: "",
        avatarId: null,
        prompts: {
          interests: "",
          comfortMovie: "",
          comfortSong: "",
          comfortFood: "",
          unknownFact: "",
        },
      });
    expect(res.status).toBe(403);
  });
});

describe("admin", () => {
  it("blocks participants from admin routes", async () => {
    await makeUser("asha@example.com");
    const token = await login("asha@example.com");
    expect((await request(app).get("/api/admin/participants").set(bearer(token))).status).toBe(403);
  });

  it("adds participants, returns passwords once, and those passwords work", async () => {
    await makeUser("hr@example.com", { role: "admin" });
    const token = await login("hr@example.com");
    const res = await request(app)
      .post("/api/admin/participants")
      .set(bearer(token))
      .send({
        entries: [
          { email: "New@Example.com", displayName: "Nia" },
          { email: "hr@example.com" },
          { email: "new@example.com" },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.created).toHaveLength(1);
    expect(res.body.skipped.map((s: { reason: string }) => s.reason).sort()).toEqual([
      "Already added",
      "Listed twice",
    ]);
    const { password } = res.body.created[0];
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "new@example.com", password });
    expect(loginRes.status).toBe(200);
  });

  it("reset password signs the person out and issues a working password", async () => {
    await makeUser("hr@example.com", { role: "admin" });
    const asha = await makeUser("asha@example.com");
    const ashaToken = await login("asha@example.com");
    const token = await login("hr@example.com");
    const reset = await request(app)
      .post(`/api/admin/participants/${asha._id}/reset-password`)
      .set(bearer(token));
    expect(reset.status).toBe(200);
    expect((await request(app).get("/api/me").set(bearer(ashaToken))).status).toBe(401);
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "asha@example.com", password: reset.body.password });
    expect(res.status).toBe(200);
  });

  it("stops an admin from locking themselves out", async () => {
    const hr = await makeUser("hr@example.com", { role: "admin" });
    const token = await login("hr@example.com");
    const res = await request(app)
      .patch(`/api/admin/participants/${hr._id}`)
      .set(bearer(token))
      .send({ role: "participant" });
    expect(res.status).toBe(400);
  });

  it("rejects an out-of-order timeline", async () => {
    await makeUser("hr@example.com", { role: "admin" });
    const token = await login("hr@example.com");
    const res = await request(app)
      .put("/api/admin/event")
      .set(bearer(token))
      .send({ readOnlyAt: "2026-12-01T00:00:00.000Z" });
    expect(res.status).toBe(400);
  });
});

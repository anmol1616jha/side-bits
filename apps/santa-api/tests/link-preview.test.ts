import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Gift } from "../src/models/gift.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import {
  allowsFraming,
  clearLinkPreviewCache,
  isBlockedAddress,
  isBotWall,
  readMeta,
} from "../src/services/link-preview.ts";
import { app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

const SITE = ["https://side-bits.example.com"];

describe("private addresses are never fetched", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "not-an-ip",
  ])("%s is blocked", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(["8.8.8.8", "142.250.183.14", "2606:4700:4700::1111"])("%s is allowed", (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });
});

describe("frame detection", () => {
  it("allows pages that don't object", () => {
    expect(allowsFraming({}, SITE)).toBe(true);
    expect(allowsFraming({ "content-security-policy": "default-src 'self'" }, SITE)).toBe(true);
    expect(allowsFraming({ "content-security-policy": "frame-ancestors *" }, SITE)).toBe(true);
    expect(
      allowsFraming(
        { "content-security-policy": "frame-ancestors https://side-bits.example.com" },
        SITE,
      ),
    ).toBe(true);
    expect(
      allowsFraming({ "content-security-policy": "frame-ancestors 'self' *.example.com" }, SITE),
    ).toBe(true);
  });

  it("refuses X-Frame-Options and frame-ancestors that leave us out", () => {
    expect(allowsFraming({ "x-frame-options": "DENY" }, SITE)).toBe(false);
    expect(allowsFraming({ "x-frame-options": "SAMEORIGIN" }, SITE)).toBe(false);
    expect(allowsFraming({ "content-security-policy": "frame-ancestors 'none'" }, SITE)).toBe(
      false,
    );
    expect(
      allowsFraming(
        { "content-security-policy": "script-src 'self'; frame-ancestors 'self' https://a.com" },
        SITE,
      ),
    ).toBe(false);
  });
});

describe("reading a page", () => {
  const base = new URL("https://shop.example.com/items/42");

  it("prefers Open Graph, makes links absolute and decodes entities", () => {
    const meta = readMeta(
      `<html><head><title>Plain title</title>
        <meta property="og:title" content="Cosy &amp; warm socks">
        <meta name="description" content="Fallback">
        <meta property="og:description" content='Knitted by elves &#8212; really'>
        <meta property="og:site_name" content="Elf Shop">
        <meta property="og:image" content="/img/socks.jpg">
        <link rel="icon" href="/favicon.png"><link rel="apple-touch-icon" href="/touch.png">
      </head></html>`,
      base,
    );
    expect(meta).toEqual({
      title: "Cosy & warm socks",
      description: "Knitted by elves — really",
      siteName: "Elf Shop",
      image: "https://shop.example.com/img/socks.jpg",
      icon: "https://shop.example.com/touch.png",
    });
  });

  it("falls back to the title tag, the description and /favicon.ico", () => {
    const meta = readMeta(
      `<title>  Just a page </title><meta name="description" content="Hello">`,
      base,
    );
    expect(meta.title).toBe("Just a page");
    expect(meta.description).toBe("Hello");
    expect(meta.image).toBeNull();
    expect(meta.icon).toBe("https://shop.example.com/favicon.ico");
  });

  it("ignores non-web image links", () => {
    const meta = readMeta(`<meta property="og:image" content="javascript:alert(1)">`, base);
    expect(meta.image).toBeNull();
  });
});

describe("the stage's preview route", () => {
  beforeAll(startDb);
  afterAll(stopDb);

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  let hr: string;
  let asha: string;
  let giftId: string;

  beforeEach(async () => {
    await resetDb();
    clearLinkPreviewCache();
    const hrUser = await makeUser("hr@example.com", { role: "admin", participates: false });
    const ashaUser = await makeUser("asha@example.com");
    const benUser = await makeUser("ben@example.com");
    hr = await login("hr@example.com");
    asha = await login("asha@example.com");
    void hrUser;
    const gift = await Gift.create({
      senderId: ashaUser._id,
      recipientId: benUser._id,
      kind: "additional",
      // Written straight to the database: the gift form would refuse this, the guard must too.
      url: "https://localhost/secret",
      message: "hi",
    });
    giftId = gift._id.toString();
  });

  const preview = (token: string, id = giftId) =>
    request(app).get(`/api/admin/reveal/gifts/${id}/preview`).set(bearer(token));

  it("is HR-only and closed before the live reveal", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    expect((await preview(asha)).status).toBe(403);
    await updateEventSettings({ stateOverride: "ADDITIONAL_GIFTS" });
    expect((await preview(hr)).status).toBe(403);
  });

  it("only previews gifts already opened on stage", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    expect((await preview(hr)).status).toBe(404);
    expect((await preview(hr, "not-an-id")).status).toBe(404);
  });

  it("never fetches a name that resolves to a private address", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    await Gift.updateOne({ _id: giftId }, { $set: { giftRevealedAt: new Date() } });
    const res = await preview(hr);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      url: "https://localhost/secret",
      frameable: null,
      title: null,
      description: null,
      siteName: null,
      image: null,
      icon: null,
    });
  });
});

describe("bot walls", () => {
  const base = new URL("https://shop.example.com/");
  it("spots challenge pages so they don't pose as the gift", () => {
    const cf = `<title>Just a moment...</title>`;
    expect(isBotWall(cf, readMeta(cf, base))).toBe(true);
    const captcha = `<title>Amazon.in</title><form action="/errors/validateCaptcha">`;
    expect(isBotWall(captcha, readMeta(captcha, base))).toBe(true);
  });

  it("leaves real pages alone", () => {
    const page = `<title>Cosy socks</title><meta property="og:image" content="/a.jpg"><script src="https://www.google.com/recaptcha/api.js"></script>`;
    expect(isBotWall(page, readMeta(page, base))).toBe(false);
  });
});

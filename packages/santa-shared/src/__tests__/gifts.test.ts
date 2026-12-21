import { describe, expect, it } from "vitest";
import { additionalGiftSchema, canEditMainGift, giftLinkType, normalizeGiftUrl } from "../index.ts";

describe("normalizeGiftUrl", () => {
  it("adds https to a bare address", () => {
    expect(normalizeGiftUrl(" youtube.com/watch?v=abc ")).toEqual({
      ok: true,
      url: "https://youtube.com/watch?v=abc",
    });
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,hi",
    "file:///etc/passwd",
    "ftp://x.com/a",
    "http://localhost:3000",
    "http://192.168.1.4/x",
    "https://user:pw@example.com",
    "hello",
  ])("refuses %s", (input) => {
    expect(normalizeGiftUrl(input).ok).toBe(false);
  });
});

describe("gift messages", () => {
  it("strips control characters and requires text", () => {
    const ok = additionalGiftSchema.safeParse({
      recipientId: "a".repeat(24),
      url: "example.com",
      message: "Hi\u0007 there",
    });
    expect(ok.success && ok.data.message).toBe("Hi there");
    expect(
      additionalGiftSchema.safeParse({
        recipientId: "a".repeat(24),
        url: "example.com",
        message: "  ",
      }).success,
    ).toBe(false);
  });
});

describe("gift windows", () => {
  const settings = {
    mainGiftCutoffAt: "2026-12-24T05:45:00.000Z",
    allowAdditionalGifts: true,
    stateOverride: null,
  };
  it("closes main gifts at the cutoff", () => {
    expect(canEditMainGift("GIFT_SUBMISSION", settings, new Date("2026-12-23T00:00:00Z"))).toBe(
      true,
    );
    expect(canEditMainGift("ADDITIONAL_GIFTS", settings, new Date("2026-12-24T06:00:00Z"))).toBe(
      false,
    );
    expect(canEditMainGift("PROFILE_ONBOARDING", settings, new Date("2026-12-21T00:00:00Z"))).toBe(
      false,
    );
  });
});

it("guesses link types", () => {
  expect(giftLinkType("https://open.spotify.com/track/1")).toBe("music");
  expect(giftLinkType("https://youtu.be/x")).toBe("video");
  expect(giftLinkType("https://example.com")).toBe("link");
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  accessToken,
  isCorrectPassword,
  isPrivateAccessConfigured,
  isValidAccessToken,
  safeUnlockDestination,
} from "../private-access";

describe("private access", () => {
  beforeEach(() => vi.stubEnv("PRIVATE_TOOLS_PASSWORD", "open sesame"));
  afterEach(() => vi.unstubAllEnvs());

  it("accepts only the configured password", () => {
    expect(isCorrectPassword("open sesame")).toBe(true);
    expect(isCorrectPassword("open sesame ")).toBe(false);
    expect(isCorrectPassword("")).toBe(false);
  });

  it("accepts only a token made from the current password", () => {
    expect(isValidAccessToken(accessToken("open sesame"))).toBe(true);
    expect(isValidAccessToken(accessToken("old password"))).toBe(false);
    expect(isValidAccessToken("open sesame")).toBe(false);
    expect(isValidAccessToken(undefined)).toBe(false);
  });

  it("stays locked for everyone when no password is set", () => {
    vi.stubEnv("PRIVATE_TOOLS_PASSWORD", "");
    expect(isPrivateAccessConfigured()).toBe(false);
    expect(isCorrectPassword("")).toBe(false);
    expect(isValidAccessToken(accessToken(""))).toBe(false);
  });

  it("only redirects to private paths after unlocking", () => {
    expect(safeUnlockDestination("/private/hidden-notes")).toBe("/private/hidden-notes");
    expect(safeUnlockDestination("/private")).toBe("/private");
    expect(safeUnlockDestination("/private/")).toBeNull();
    expect(safeUnlockDestination("/privateer")).toBeNull();
    expect(safeUnlockDestination("https://evil.example")).toBeNull();
    expect(safeUnlockDestination("//evil.example/private/x")).toBeNull();
    expect(safeUnlockDestination("/private/../projects")).toBeNull();
    expect(safeUnlockDestination(undefined)).toBeNull();
    expect(safeUnlockDestination(["/private/a"])).toBeNull();
  });
});

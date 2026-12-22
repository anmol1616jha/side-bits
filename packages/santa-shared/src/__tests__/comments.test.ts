import { describe, expect, it } from "vitest";
import { COMMENT_MAX_LENGTH, commentInputSchema, commentsOpen } from "../index.ts";

describe("commentsOpen", () => {
  it("opens with the directory and freezes in memory mode", () => {
    expect(commentsOpen("SETUP")).toBe(false);
    expect(commentsOpen("PROFILE_ONBOARDING")).toBe(true);
    expect(commentsOpen("LIVE_REVEAL")).toBe(true);
    expect(commentsOpen("PUBLIC_REVEAL")).toBe(true);
    expect(commentsOpen("MEMORY_READ_ONLY")).toBe(false);
  });
});

describe("commentInputSchema", () => {
  it("trims and squashes runs of blank lines", () => {
    const parsed = commentInputSchema.parse({ text: "  Lovely!\n\n\n\nSo festive  " });
    expect(parsed.text).toBe("Lovely!\n\nSo festive");
  });

  it("rejects empty and over-long comments", () => {
    expect(commentInputSchema.safeParse({ text: "   " }).success).toBe(false);
    expect(commentInputSchema.safeParse({ text: "a".repeat(COMMENT_MAX_LENGTH) }).success).toBe(
      true,
    );
    expect(commentInputSchema.safeParse({ text: "a".repeat(COMMENT_MAX_LENGTH + 1) }).success).toBe(
      false,
    );
  });
});

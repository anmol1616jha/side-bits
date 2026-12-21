import { describe, expect, it } from "vitest";
import {
  computeEventState,
  isoToZonedInput,
  profileUpdateSchema,
  zonedInputToIso,
  type EventSettings,
} from "../index.ts";

const timeline = {
  profileOpenAt: "2026-12-21T03:30:00.000Z",
  assignmentRevealAt: "2026-12-22T04:30:00.000Z",
  giftSubmissionOpenAt: "2026-12-22T04:30:00.000Z",
  additionalGiftsOpenAt: "2026-12-23T03:30:00.000Z",
  liveRevealAt: "2026-12-24T05:45:00.000Z",
  publicRevealAt: "2026-12-24T07:00:00.000Z",
  readOnlyAt: "2026-12-24T08:30:00.000Z",
  stateOverride: null,
} satisfies Partial<EventSettings>;

describe("computeEventState", () => {
  it("walks the timeline", () => {
    expect(computeEventState(timeline, new Date("2026-12-20T00:00:00Z"))).toBe("SETUP");
    expect(computeEventState(timeline, new Date("2026-12-21T10:00:00Z"))).toBe(
      "PROFILE_ONBOARDING",
    );
    // Assignment reveal and gift submission open together, so ASSIGNMENTS_OPEN is skipped.
    expect(computeEventState(timeline, new Date("2026-12-22T05:00:00Z"))).toBe("GIFT_SUBMISSION");
    expect(computeEventState(timeline, new Date("2026-12-23T10:00:00Z"))).toBe("ADDITIONAL_GIFTS");
    expect(computeEventState(timeline, new Date("2026-12-24T06:00:00Z"))).toBe("LIVE_REVEAL");
    expect(computeEventState(timeline, new Date("2026-12-24T07:30:00Z"))).toBe("PUBLIC_REVEAL");
    expect(computeEventState(timeline, new Date("2026-12-25T00:00:00Z"))).toBe("MEMORY_READ_ONLY");
  });

  it("respects a manual override", () => {
    expect(
      computeEventState(
        { ...timeline, stateOverride: "LIVE_REVEAL" },
        new Date("2026-12-20T00:00:00Z"),
      ),
    ).toBe("LIVE_REVEAL");
  });
});

describe("zone conversion", () => {
  it("round-trips India time", () => {
    const iso = zonedInputToIso("2026-12-24T11:15", "Asia/Kolkata");
    expect(iso).toBe("2026-12-24T05:45:00.000Z");
    expect(isoToZonedInput(iso, "Asia/Kolkata")).toBe("2026-12-24T11:15");
  });

  it("handles a zone with daylight saving", () => {
    const iso = zonedInputToIso("2026-07-01T09:00", "Europe/London");
    expect(iso).toBe("2026-07-01T08:00:00.000Z");
  });
});

describe("profileUpdateSchema", () => {
  it("rejects an out-of-range avatar", () => {
    const result = profileUpdateSchema.safeParse({
      displayName: "Asha",
      description: "",
      avatarId: 50,
      prompts: {
        interests: "",
        comfortMovie: "",
        comfortSong: "",
        comfortFood: "",
        unknownFact: "",
      },
    });
    expect(result.success).toBe(false);
  });
});

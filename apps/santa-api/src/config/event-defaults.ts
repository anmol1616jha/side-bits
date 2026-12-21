import { zonedInputToIso, type EventSettings } from "@side-bits/santa-shared";

/**
 * Starting timeline for the first event (Mon 21 – Thu 24 Dec 2026, India time).
 * Used only to create the settings document the first time; HR edits them in the admin screen.
 */
export function defaultEventSettings(): EventSettings {
  const timezone = "Asia/Kolkata";
  const at = (local: string) => zonedInputToIso(local, timezone);
  const liveRevealAt = at("2026-12-24T11:15");
  return {
    eventName: "KrazyTech Secret Santa 2026",
    timezone,
    profileOpenAt: at("2026-12-21T00:00"),
    assignmentRevealAt: at("2026-12-22T10:00"),
    giftSubmissionOpenAt: at("2026-12-22T10:00"),
    additionalGiftsOpenAt: at("2026-12-23T00:00"),
    liveRevealAt,
    publicRevealAt: at("2026-12-24T12:30"),
    readOnlyAt: at("2026-12-24T14:00"),
    mainGiftCutoffAt: liveRevealAt,
    messageCharacterLimit: 400,
    allowAdditionalGifts: true,
    stateOverride: null,
  };
}

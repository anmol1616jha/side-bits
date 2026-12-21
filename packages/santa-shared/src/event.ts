/**
 * The event timeline and the one place that turns it into a state.
 * The API enforces permissions from `computeEventState`; the pages only use it for display.
 */

export const EVENT_STATES = [
  "SETUP",
  "PROFILE_ONBOARDING",
  "ASSIGNMENTS_OPEN",
  "GIFT_SUBMISSION",
  "ADDITIONAL_GIFTS",
  "LIVE_REVEAL",
  "PUBLIC_REVEAL",
  "MEMORY_READ_ONLY",
] as const;
export type EventState = (typeof EVENT_STATES)[number];

/** Timeline fields, in order. Each one starts the state of the same index + 1. */
export const TIMELINE_FIELDS = [
  "profileOpenAt",
  "assignmentRevealAt",
  "giftSubmissionOpenAt",
  "additionalGiftsOpenAt",
  "liveRevealAt",
  "publicRevealAt",
  "readOnlyAt",
] as const;
export type TimelineField = (typeof TIMELINE_FIELDS)[number];

export type EventTimeline = Record<TimelineField, string>;

export interface EventSettings extends EventTimeline {
  eventName: string;
  timezone: string;
  /** Main gifts can be saved and edited until this moment; defaults to `liveRevealAt`. */
  mainGiftCutoffAt: string;
  messageCharacterLimit: number;
  allowAdditionalGifts: boolean;
  /** When set, HR has pinned the state by hand and the clock is ignored. */
  stateOverride: EventState | null;
}

export const TIMELINE_LABELS: Record<TimelineField, string> = {
  profileOpenAt: "Profiles open",
  assignmentRevealAt: "Secret Santa assignments revealed",
  giftSubmissionOpenAt: "Main gift submission opens",
  additionalGiftsOpenAt: "Additional gifts open",
  liveRevealAt: "Live reveal begins",
  publicRevealAt: "Public reveal opens",
  readOnlyAt: "Memory mode (read-only)",
};

export const STATE_LABELS: Record<EventState, string> = {
  SETUP: "Getting the Christmas village ready",
  PROFILE_ONBOARDING: "Profile week: meet your colleagues",
  ASSIGNMENTS_OPEN: "Assignments are out",
  GIFT_SUBMISSION: "Gift wrapping season",
  ADDITIONAL_GIFTS: "Extra gifts are flying",
  LIVE_REVEAL: "The live reveal is on",
  PUBLIC_REVEAL: "The big reveal is open to all",
  MEMORY_READ_ONLY: "Christmas memories",
};

export function computeEventState(
  settings: Pick<EventSettings, TimelineField | "stateOverride">,
  now: Date = new Date(),
): EventState {
  if (settings.stateOverride) return settings.stateOverride;
  const time = now.getTime();
  let state: EventState = "SETUP";
  TIMELINE_FIELDS.forEach((field, index) => {
    if (time >= new Date(settings[field]).getTime()) state = EVENT_STATES[index + 1] ?? state;
  });
  return state;
}

export function stateIndex(state: EventState): number {
  return EVENT_STATES.indexOf(state);
}

/** True when `state` is `target` or any later state. */
export function isAtLeast(state: EventState, target: EventState): boolean {
  return stateIndex(state) >= stateIndex(target);
}

import {
  computeEventState,
  type EventInfo,
  type EventSettings,
  type EventSettingsUpdate,
  type EventState,
} from "@side-bits/santa-shared";
import { defaultEventSettings } from "../config/event-defaults.ts";
import { EventConfig } from "../models/event-config.ts";

const DATE_FIELDS = [
  "profileOpenAt",
  "assignmentRevealAt",
  "giftSubmissionOpenAt",
  "additionalGiftsOpenAt",
  "liveRevealAt",
  "publicRevealAt",
  "readOnlyAt",
  "mainGiftCutoffAt",
] as const;

type ConfigDoc = NonNullable<Awaited<ReturnType<typeof EventConfig.findOne>>>;

function toSettings(doc: ConfigDoc): EventSettings {
  const dates = Object.fromEntries(
    DATE_FIELDS.map((field) => [field, doc[field].toISOString()]),
  ) as Record<(typeof DATE_FIELDS)[number], string>;
  return {
    eventName: doc.eventName,
    timezone: doc.timezone,
    ...dates,
    messageCharacterLimit: doc.messageCharacterLimit,
    allowAdditionalGifts: doc.allowAdditionalGifts,
    stateOverride: (doc.stateOverride ?? null) as EventState | null,
  };
}

async function loadConfig(): Promise<ConfigDoc> {
  const existing = await EventConfig.findOne({ key: "main" });
  if (existing) return existing;
  // upsert keeps two first requests from creating two documents.
  return EventConfig.findOneAndUpdate(
    { key: "main" },
    { $setOnInsert: { key: "main", ...defaultEventSettings() } },
    { upsert: true, returnDocument: "after" },
  ) as Promise<ConfigDoc>;
}

export async function getEventSettings(): Promise<EventSettings> {
  return toSettings(await loadConfig());
}

/** The single source of truth for "what phase is the event in right now". */
export async function getEventInfo(now = new Date()): Promise<EventInfo> {
  const settings = await getEventSettings();
  return { settings, state: computeEventState(settings, now), serverTime: now.toISOString() };
}

export async function getEventState(now = new Date()): Promise<EventState> {
  return (await getEventInfo(now)).state;
}

export async function updateEventSettings(update: EventSettingsUpdate): Promise<EventSettings> {
  const doc = await loadConfig();
  doc.set(update);
  await doc.save();
  return toSettings(doc);
}

/** Claims the one-time draw. Returns false if names were already drawn (or are being drawn). */
export async function claimDraw(): Promise<boolean> {
  await loadConfig();
  const claimed = await EventConfig.findOneAndUpdate(
    { key: "main", drawnAt: null },
    { $set: { drawnAt: new Date() } },
    { returnDocument: "after" },
  );
  return claimed !== null;
}

export async function releaseDraw(): Promise<void> {
  await EventConfig.updateOne({ key: "main" }, { $set: { drawnAt: null } });
}

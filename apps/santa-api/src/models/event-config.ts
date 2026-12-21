import { Schema, model } from "mongoose";
import { EVENT_STATES } from "@side-bits/santa-shared";

/** A single document (key "main") holds the event's settings. */
const eventConfigSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    eventName: { type: String, required: true },
    timezone: { type: String, required: true },
    profileOpenAt: { type: Date, required: true },
    assignmentRevealAt: { type: Date, required: true },
    giftSubmissionOpenAt: { type: Date, required: true },
    additionalGiftsOpenAt: { type: Date, required: true },
    liveRevealAt: { type: Date, required: true },
    publicRevealAt: { type: Date, required: true },
    readOnlyAt: { type: Date, required: true },
    mainGiftCutoffAt: { type: Date, required: true },
    messageCharacterLimit: { type: Number, required: true },
    allowAdditionalGifts: { type: Boolean, required: true },
    stateOverride: { type: String, enum: [...EVENT_STATES, null], default: null },
    /** Set atomically when names are drawn, so two clicks can't draw twice. Not an HR setting. */
    drawnAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const EventConfig = model("EventConfig", eventConfigSchema);

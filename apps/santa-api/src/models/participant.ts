import { Schema, model, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";
import { MIN_PHOTOS, ROLES } from "@side-bits/santa-shared";

const promptsSchema = new Schema(
  {
    interests: { type: String, default: "" },
    comfortMovie: { type: String, default: "" },
    comfortSong: { type: String, default: "" },
    comfortFood: { type: String, default: "" },
    unknownFact: { type: String, default: "" },
  },
  { _id: false },
);

const participantSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    displayName: { type: String, default: "" },
    role: { type: String, enum: ROLES, default: "participant" },
    /** HR accounts can run the event without being in the gift exchange. */
    participates: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    passwordHash: { type: String, required: true },
    avatarId: { type: Number, default: null },
    description: { type: String, default: "" },
    prompts: { type: promptsSchema, default: () => ({}) },
    photoIds: { type: [Schema.Types.ObjectId], default: [] },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type ParticipantFields = InferSchemaType<typeof participantSchema> & { _id: Types.ObjectId };
export type ParticipantDoc = HydratedDocument<InferSchemaType<typeof participantSchema>>;

export const Participant = model("Participant", participantSchema);

export function isProfileComplete(p: {
  displayName: string;
  avatarId?: number | null;
  description: string;
  photoIds: unknown[];
}): boolean {
  return (
    p.displayName.trim().length > 0 &&
    p.avatarId !== null &&
    p.avatarId !== undefined &&
    p.description.trim().length > 0 &&
    p.photoIds.length >= MIN_PHOTOS
  );
}

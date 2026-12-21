import { Schema, model } from "mongoose";

/** Only a hash of each login token is stored, so a database leak can't be replayed. */
const sessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    participantId: { type: Schema.Types.ObjectId, required: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
// MongoDB deletes expired sessions by itself.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = model("Session", sessionSchema);

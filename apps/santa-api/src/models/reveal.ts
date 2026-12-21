import { Schema, model } from "mongoose";

/** Per recipient: a row once they're fully revealed. "Reveal later" just leaves them in the pool. */
const recipientRevealSchema = new Schema(
  {
    recipientId: { type: Schema.Types.ObjectId, required: true, unique: true },
    status: { type: String, enum: ["revealed"], required: true },
  },
  { timestamps: true },
);
export const RecipientReveal = model("RecipientReveal", recipientRevealSchema);

/** The single live stage: who is in the spotlight right now. Survives refreshes and restarts. */
const revealStageSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    currentRecipientId: { type: Schema.Types.ObjectId, default: null },
  },
  { timestamps: true },
);
export const RevealStage = model("RevealStage", revealStageSchema);

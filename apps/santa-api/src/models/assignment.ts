import { Schema, model } from "mongoose";

/** One row per Santa. Both sides are unique, so nobody gives or receives twice. */
const assignmentSchema = new Schema(
  {
    santaId: { type: Schema.Types.ObjectId, required: true, unique: true },
    recipientId: { type: Schema.Types.ObjectId, required: true, unique: true },
    /** When the Santa opened their envelope. */
    openedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Assignment = model("Assignment", assignmentSchema);

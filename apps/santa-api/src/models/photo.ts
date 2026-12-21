import { Schema, model } from "mongoose";

/**
 * Profile photos live in the database: Render's free disk is wiped on every restart,
 * and 29 people × 4 small photos fits comfortably in a free Atlas cluster.
 */
const photoSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const Photo = model("Photo", photoSchema);

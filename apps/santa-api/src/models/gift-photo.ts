import { Schema, model } from "mongoose";

/**
 * Pictures for photo gifts. Kept apart from profile photos so neither feature can touch the other.
 * Served only through their gift (/api/gifts/:id/photo), with the gift's visibility rules.
 */
const giftPhotoSchema = new Schema(
  {
    senderId: { type: Schema.Types.ObjectId, required: true, index: true },
    mime: { type: String, required: true },
    bytes: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const GiftPhoto = model("GiftPhoto", giftPhotoSchema);

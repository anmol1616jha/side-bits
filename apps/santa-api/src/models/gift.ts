import { Schema, model } from "mongoose";
import { GIFT_KINDS } from "@side-bits/santa-shared";

const giftSchema = new Schema(
  {
    /** Private: never sent to participants other than the sender before the reveal. */
    senderId: { type: Schema.Types.ObjectId, required: true, index: true },
    recipientId: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: GIFT_KINDS, required: true },
    /** Empty for a photo gift. (Mongoose's `required` would refuse an empty string.) */
    url: { type: String, default: "" },
    /** A photo gift's picture, in the `giftphotos` collection. Null for link gifts. */
    photoId: { type: Schema.Types.ObjectId, default: null },
    message: { type: String, required: true },
    /** HR's private note to the sender that the link didn't open. Cleared when the gift changes. */
    flagNote: { type: String, default: null },
    /** Filled in by the Thursday reveal. */
    giftRevealedAt: { type: Date, default: null },
    senderRevealedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
// At most one main gift per Santa, enforced by the database rather than by a check-then-insert.
giftSchema.index(
  { senderId: 1 },
  { unique: true, partialFilterExpression: { kind: "main" }, name: "one_main_gift_per_santa" },
);
giftSchema.index({ recipientId: 1, kind: 1, giftRevealedAt: 1 });

export const Gift = model("Gift", giftSchema);

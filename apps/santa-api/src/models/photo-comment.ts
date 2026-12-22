import { Schema, model } from "mongoose";

/**
 * Comments on profile photos. Their own collection, so they can be dropped after the event
 * without touching profiles or photos. Removing a photo removes its comments.
 */
const photoCommentSchema = new Schema(
  {
    photoId: { type: Schema.Types.ObjectId, required: true },
    /** Whose photo it is: lets one query load every comment on a profile. */
    ownerId: { type: Schema.Types.ObjectId, required: true },
    authorId: { type: Schema.Types.ObjectId, required: true },
    text: { type: String, required: true },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
photoCommentSchema.index({ ownerId: 1, createdAt: 1 });
photoCommentSchema.index({ photoId: 1 });

export const PhotoComment = model("PhotoComment", photoCommentSchema);

import type { Types } from "mongoose";
import { MAX_PHOTO_BYTES, MAX_PHOTO_GIFTS } from "@side-bits/santa-shared";
import { GiftPhoto } from "../models/gift-photo.ts";
import { sniffImage } from "../routes/me.ts";
import { HttpError } from "../utils/http-error.ts";

/**
 * Checks and stores a gift photo sent as a data URL. `replacing` is the photo this one takes the
 * place of (re-wrapping the main gift), so it doesn't count toward the cap.
 */
export async function storeGiftPhoto(
  senderId: Types.ObjectId,
  dataUrl: string,
  replacing?: Types.ObjectId | null,
): Promise<Types.ObjectId> {
  const data = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  if (data.length > MAX_PHOTO_BYTES) throw new HttpError(413, "That photo is too large.");
  const mime = sniffImage(data);
  if (!mime) throw new HttpError(400, "That file doesn't look like a JPEG, PNG or WebP image.");
  const others = await GiftPhoto.countDocuments({
    senderId,
    ...(replacing ? { _id: { $ne: replacing } } : {}),
  });
  if (others >= MAX_PHOTO_GIFTS) {
    throw new HttpError(
      400,
      `You can send up to ${MAX_PHOTO_GIFTS} photo gifts. Send a link instead, or take a photo gift back first.`,
    );
  }
  const photo = await GiftPhoto.create({ senderId, mime, bytes: data.length, data });
  return photo._id;
}

export async function dropGiftPhoto(id: Types.ObjectId | null | undefined): Promise<void> {
  if (id) await GiftPhoto.deleteOne({ _id: id });
}

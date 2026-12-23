import { Router } from "express";
import {
  isAtLeast,
  photoUploadSchema,
  profileUpdateSchema,
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
} from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import type { ParticipantDoc, ParticipantFields } from "../models/participant.ts";
import { Photo } from "../models/photo.ts";
import { PhotoComment } from "../models/photo-comment.ts";
import { getEventState } from "../services/event-settings.ts";
import { toMe } from "../services/serialize.ts";
import { HttpError } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

export async function serializeMe(user: ParticipantDoc) {
  return toMe(user.toObject() as ParticipantFields);
}

async function assertProfileEditable() {
  const state = await getEventState();
  if (isAtLeast(state, "LIVE_REVEAL")) {
    throw new HttpError(403, "Profiles are locked now that the reveal has started.");
  }
}

/** Checks the bytes really are the image type they claim to be. */
export function sniffImage(data: Buffer): string | null {
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff)
    return "image/jpeg";
  if (
    data.length > 8 &&
    data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }
  if (
    data.length > 12 &&
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function meRouter() {
  const router = Router();

  router.get("/", async (_req, res) => {
    res.json(await serializeMe(auth(res).user));
  });

  router.put("/profile", async (req, res) => {
    await assertProfileEditable();
    const update = parseBody(profileUpdateSchema, req.body);
    const { user } = auth(res);
    user.set({
      displayName: update.displayName,
      description: update.description,
      avatarId: update.avatarId,
      prompts: update.prompts,
    });
    await user.save();
    res.json(await serializeMe(user));
  });

  router.post("/photos", async (req, res) => {
    await assertProfileEditable();
    const { dataUrl } = parseBody(photoUploadSchema, req.body);
    const { user } = auth(res);
    if (user.photoIds.length >= MAX_PHOTOS) {
      throw new HttpError(400, `You can add up to ${MAX_PHOTOS} photos. Remove one first.`);
    }
    const data = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    if (data.length > MAX_PHOTO_BYTES) throw new HttpError(413, "That photo is too large.");
    const mime = sniffImage(data);
    if (!mime) throw new HttpError(400, "That file doesn't look like a JPEG, PNG or WebP image.");

    const photo = await Photo.create({ ownerId: user._id, mime, bytes: data.length, data });
    user.photoIds.push(photo._id);
    await user.save();
    res.status(201).json(await serializeMe(user));
  });

  router.delete("/photos/:photoId", async (req, res) => {
    await assertProfileEditable();
    const photoId = requireId(req.params.photoId);
    const { user } = auth(res);
    const index = user.photoIds.findIndex((id) => id.toString() === photoId);
    if (index === -1) throw new HttpError(404, "That photo isn't on your profile.");
    user.photoIds.splice(index, 1);
    await user.save();
    await Photo.deleteOne({ _id: photoId, ownerId: user._id });
    // A removed (or replaced) photo takes its comments with it.
    await PhotoComment.deleteMany({ photoId, ownerId: user._id });
    res.json(await serializeMe(user));
  });

  return router;
}

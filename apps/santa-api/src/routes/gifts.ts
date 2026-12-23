import { Router } from "express";
import type { Types } from "mongoose";
import { rateLimit } from "express-rate-limit";
import {
  MAX_PILE_BOXES,
  additionalGiftSchema,
  canEditMainGift,
  canSendAdditionalGifts,
  mainGiftSchema,
  memoryWallOpen,
  receivedGiftsVisible,
  type EventInfo,
  type GiftPiles,
  type GiftStudioState,
} from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { Gift } from "../models/gift.ts";
import { GiftPhoto } from "../models/gift-photo.ts";
import { Participant } from "../models/participant.ts";
import { getEventInfo, getEventState } from "../services/event-settings.ts";
import { dropGiftPhoto, storeGiftPhoto } from "../services/gift-photos.ts";
import { assignmentFor, assignmentView, toSentGifts } from "../services/gift-access.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

function checkMessageLength(message: string, info: EventInfo) {
  const limit = info.settings.messageCharacterLimit;
  if (message.length > limit) throw new HttpError(400, `Keep your message to ${limit} characters.`);
}

function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: number }).code === 11000;
}

export function giftsRouter() {
  const router = Router();

  // Generous, but stops a script from burying someone in boxes.
  const sendLimit = rateLimit({
    windowMs: 60 * 60_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => `gift:${auth(res).user._id.toString()}`,
    message: { error: "That's a lot of gifts in one hour! Take a breather and try again later." },
  });

  router.get("/assignments/me", async (_req, res) => {
    res.json(await assignmentView(auth(res).user._id, await getEventInfo()));
  });

  router.post("/assignments/me/open", async (_req, res) => {
    const { user } = auth(res);
    const info = await getEventInfo();
    const view = await assignmentView(user._id, info);
    if (view.status !== "ready")
      throw new HttpError(403, "Your envelope is still sealed. No peeking!");
    const assignment = await assignmentFor(user._id);
    if (assignment && !assignment.openedAt) {
      assignment.openedAt = new Date();
      await assignment.save();
    }
    res.json(await assignmentView(user._id, info));
  });

  router.get("/gifts/studio", async (_req, res) => {
    const { user } = auth(res);
    const info = await getEventInfo();
    const mine = await Gift.find({ senderId: user._id }).sort({ createdAt: -1 }).lean();
    const sent = await toSentGifts(mine);
    const state: GiftStudioState = {
      assignment: await assignmentView(user._id, info),
      mainGift: sent.find((g) => g.kind === "main") ?? null,
      additionalGifts: sent.filter((g) => g.kind === "additional"),
      canEditMain: canEditMainGift(info.state, info.settings),
      canSendAdditional: canSendAdditionalGifts(info.state, info.settings),
      messageLimit: info.settings.messageCharacterLimit,
    };
    res.json(state);
  });

  /** Creates or replaces the Santa's one main gift, always addressed to their assigned match. */
  router.put("/gifts/main", async (req, res) => {
    const { user } = auth(res);
    const info = await getEventInfo();
    if (!canEditMainGift(info.state, info.settings)) {
      throw new HttpError(403, "The main gift can't be changed right now.");
    }
    const body = parseBody(mainGiftSchema, req.body);
    const message = body.message;
    checkMessageLength(message, info);
    const assignment = await assignmentFor(user._id);
    if (!assignment) throw new HttpError(403, "You don't have a Secret Santa match yet.");

    // A link or one photo. A new photo replaces the old one; a link drops it.
    const existing = await Gift.findOne(
      { senderId: user._id, kind: "main" },
      { photoId: 1 },
    ).lean();
    const oldPhotoId = existing?.photoId ?? null;
    let url = "";
    let photoId: Types.ObjectId | null = null;
    let newPhotoId: Types.ObjectId | null = null;
    if (body.url !== undefined) url = body.url;
    else if (body.photo !== undefined)
      photoId = newPhotoId = await storeGiftPhoto(user._id, body.photo, oldPhotoId);
    else if (oldPhotoId) photoId = oldPhotoId;
    else
      throw new HttpError(400, "Your gift doesn't have a photo any more. Add a photo or a link.");

    const save = () =>
      Gift.findOneAndUpdate(
        { senderId: user._id, kind: "main" },
        { $set: { recipientId: assignment.recipientId, url, photoId, message, flagNote: null } },
        { upsert: true, returnDocument: "after", runValidators: true },
      );
    try {
      try {
        await save();
      } catch (error) {
        // Two saves at the same instant: the unique index let one win; apply this one as an update.
        if (!isDuplicateKey(error)) throw error;
        await save();
      }
    } catch (error) {
      await dropGiftPhoto(newPhotoId);
      throw error;
    }
    if (oldPhotoId && (!photoId || !oldPhotoId.equals(photoId))) await dropGiftPhoto(oldPhotoId);
    const gift = await Gift.findOne({ senderId: user._id, kind: "main" }).lean();
    res.json((await toSentGifts(gift ? [gift] : []))[0]);
  });

  router.post("/gifts/additional", sendLimit, async (req, res) => {
    const { user } = auth(res);
    const info = await getEventInfo();
    if (!canSendAdditionalGifts(info.state, info.settings)) {
      throw new HttpError(403, "Extra gifts aren't open right now.");
    }
    const { recipientId, url, photo, message } = parseBody(additionalGiftSchema, req.body);
    checkMessageLength(message, info);
    if (recipientId === user._id.toString())
      throw new HttpError(400, "Gifts are for other people!");
    const recipient = await Participant.exists({
      _id: recipientId,
      active: true,
      participates: true,
    });
    if (!recipient) throw new HttpError(404, "We couldn't find that colleague.");

    const photoId = photo !== undefined ? await storeGiftPhoto(user._id, photo) : null;
    let gift;
    try {
      gift = await Gift.create({
        senderId: user._id,
        recipientId,
        kind: "additional",
        url: url ?? "",
        photoId,
        message,
      });
    } catch (error) {
      await dropGiftPhoto(photoId);
      throw error;
    }
    res.status(201).json((await toSentGifts([gift.toObject()]))[0]);
  });

  router.delete("/gifts/additional/:id", async (req, res) => {
    const { user } = auth(res);
    const info = await getEventInfo();
    if (!canSendAdditionalGifts(info.state, info.settings)) {
      throw new HttpError(403, "Gifts can't be taken back now.");
    }
    const removed = await Gift.findOneAndDelete({
      _id: requireId(req.params.id),
      senderId: user._id,
      kind: "additional",
    });
    if (!removed) throw notFound("We couldn't find that gift.");
    await dropGiftPhoto(removed.photoId);
    res.status(204).end();
  });

  /**
   * A photo gift's picture, as visible as the gift itself: its sender and HR always (HR's review
   * and the live reveal), its recipient from the public reveal, and everyone on the memory wall.
   */
  router.get("/gifts/:id/photo", async (req, res) => {
    const { user } = auth(res);
    const gift = await Gift.findById(requireId(req.params.id), {
      senderId: 1,
      recipientId: 1,
      photoId: 1,
    }).lean();
    if (!gift?.photoId) throw notFound();
    if (!gift.senderId.equals(user._id) && user.role !== "admin") {
      const state = await getEventState();
      const allowed =
        memoryWallOpen(state) || (gift.recipientId.equals(user._id) && receivedGiftsVisible(state));
      if (!allowed) throw notFound();
    }
    const photo = await GiftPhoto.findById(gift.photoId);
    if (!photo) throw notFound();
    res.set("Content-Type", photo.mime);
    // The main gift's photo can change under the same address, so check back each time (ETag).
    res.set("Cache-Control", "private, no-cache");
    res.send(photo.data);
  });

  /** How many boxes to draw under each person. Counts only, capped, and never who sent them. */
  router.get("/gift-piles", async (_req, res) => {
    const counts = await Gift.aggregate<{ _id: unknown; n: number }>([
      { $group: { _id: "$recipientId", n: { $sum: 1 } } },
    ]);
    const piles: GiftPiles = {};
    for (const row of counts) piles[String(row._id)] = Math.min(row.n, MAX_PILE_BOXES);
    res.json(piles);
  });

  return router;
}

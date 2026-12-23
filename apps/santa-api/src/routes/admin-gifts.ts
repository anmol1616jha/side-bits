import { Router } from "express";
import {
  giftFlagSchema,
  giftPhotoRemoveSchema,
  isAtLeast,
  type AssignmentSummary,
  type GiftReviewItem,
  type SantaStatusRow,
} from "@side-bits/santa-shared";
import { z } from "zod";
import { auth } from "../middleware/auth.ts";
import { Assignment } from "../models/assignment.ts";
import { Gift } from "../models/gift.ts";
import { Participant } from "../models/participant.ts";
import { audit } from "../services/audit.ts";
import { dropGiftPhoto } from "../services/gift-photos.ts";
import { drawLoop, verifyDraw } from "../services/draw.ts";
import { claimDraw, getEventState, releaseDraw } from "../services/event-settings.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

const confirmSchema = z.object({ confirm: z.literal(true, { message: "Please confirm first." }) });
const PLAYERS = { active: true, participates: true };

/**
 * HR's view of assignments and gifts. Nothing here returns who is gifting whom: status is keyed by
 * Santa, and gift contents are listed without names.
 */
export function adminGiftsRouter() {
  const router = Router();

  router.get("/assignments", async (_req, res) => {
    const assignments = await Assignment.find().lean();
    const assigned = new Set(assignments.map((a) => a.santaId.toString()));
    const players = await Participant.find(PLAYERS, { displayName: 1, email: 1 }).lean();
    const first = assignments.reduce<Date | null>(
      (min, a) => (!min || (a.createdAt as Date) < min ? (a.createdAt as Date) : min),
      null,
    );
    const summary: AssignmentSummary = {
      generated: assignments.length > 0,
      generatedAt: first ? first.toISOString() : null,
      pairs: assignments.length,
      unassigned: players
        .filter((p) => !assigned.has(p._id.toString()))
        .map((p) => ({ id: p._id.toString(), displayName: p.displayName, email: p.email })),
    };
    res.json(summary);
  });

  /** Draws names once. There is deliberately no "draw again" while the draw is in use. */
  router.post("/assignments/generate", async (req, res) => {
    parseBody(confirmSchema, req.body);
    if (isAtLeast(await getEventState(), "LIVE_REVEAL"))
      throw new HttpError(403, "The reveal has already started.");
    const players = await Participant.find(PLAYERS, { _id: 1 }).lean();
    if (players.length < 3)
      throw new HttpError(400, "At least three people need to be in the exchange.");
    if ((await Assignment.exists({})) || !(await claimDraw())) {
      throw new HttpError(409, "Names have already been drawn.");
    }

    const ids = players.map((p) => p._id.toString());
    try {
      const pairs = drawLoop(ids);
      verifyDraw(ids, pairs);
      await Assignment.insertMany(
        pairs.map((p) => ({ santaId: p.santa, recipientId: p.recipient })),
      );
    } catch (error) {
      // We hold the draw lock, so any partial rows are ours to remove.
      await Assignment.deleteMany({});
      await releaseDraw();
      throw error;
    }
    const pairsCount = ids.length;
    await audit(
      auth(res).user,
      "assignments.generated",
      `${pairsCount} people in one loop, verified`,
    );
    res.status(201).json({ pairs: pairsCount });
  });

  /** Undo, only while nobody has used the draw: no envelope opened and no gift saved. */
  router.delete("/assignments", async (req, res) => {
    parseBody(confirmSchema, req.body);
    if (await Assignment.exists({ openedAt: { $ne: null } })) {
      throw new HttpError(
        409,
        "Someone has already opened their envelope, so the draw can't be undone.",
      );
    }
    if (await Gift.exists({}))
      throw new HttpError(409, "Gifts have already been sent, so the draw can't be undone.");
    const { deletedCount } = await Assignment.deleteMany({});
    await releaseDraw();
    await audit(
      auth(res).user,
      "assignments.undone",
      `${deletedCount} assignments removed before anyone used them`,
    );
    res.status(204).end();
  });

  router.get("/santas", async (_req, res) => {
    const [assignments, mains, people] = await Promise.all([
      Assignment.find({}, { santaId: 1, openedAt: 1 }).lean(),
      Gift.find({ kind: "main" }, { senderId: 1 }).lean(),
      Participant.find(PLAYERS, { displayName: 1, email: 1 })
        .collation({ locale: "en" })
        .sort({ displayName: 1 })
        .lean(),
    ]);
    const opened = new Map(assignments.map((a) => [a.santaId.toString(), Boolean(a.openedAt)]));
    const wrapped = new Set(mains.map((g) => g.senderId.toString()));
    const rows: SantaStatusRow[] = people
      .filter((p) => opened.has(p._id.toString()))
      .map((p) => ({
        santaId: p._id.toString(),
        displayName: p.displayName,
        email: p.email,
        opened: opened.get(p._id.toString()) ?? false,
        mainGiftWrapped: wrapped.has(p._id.toString()),
      }));
    res.json(rows);
  });

  /** Every gift's link and message, newest first, without sender or recipient. */
  router.get("/gifts/review", async (_req, res) => {
    const gifts = await Gift.find(
      {},
      {
        kind: 1,
        url: 1,
        photoId: 1,
        message: 1,
        flagNote: 1,
        updatedAt: 1,
      },
    )
      .sort({ updatedAt: -1 })
      .lean();
    const items: GiftReviewItem[] = gifts.map((g) => ({
      id: g._id.toString(),
      kind: g.kind as GiftReviewItem["kind"],
      url: g.url,
      photo: Boolean(g.photoId),
      message: g.message,
      flagNote: g.flagNote ?? null,
    }));
    res.json(items);
  });

  router.post("/gifts/:id/flag", async (req, res) => {
    const { note } = parseBody(giftFlagSchema, req.body ?? {});
    const gift = await Gift.findByIdAndUpdate(
      requireId(req.params.id),
      { $set: { flagNote: note } },
      { timestamps: false },
    );
    if (!gift) throw notFound("We couldn't find that gift.");
    await audit(auth(res).user, "gift.flagged", `gift ${gift._id.toString()}`);
    res.status(204).end();
  });

  /**
   * Takes a photo off a gift (say, not right for the office). The gift and its message stay; only
   * its sender gets a note asking for a different photo or a link.
   */
  router.delete("/gifts/:id/photo", async (req, res) => {
    const { note } = parseBody(giftPhotoRemoveSchema, req.body ?? {});
    const gift = await Gift.findById(requireId(req.params.id), { photoId: 1 }).lean();
    if (!gift) throw notFound("We couldn't find that gift.");
    if (!gift.photoId) throw new HttpError(409, "That gift has no photo.");
    await Gift.updateOne(
      { _id: gift._id, photoId: gift.photoId },
      { $set: { photoId: null, flagNote: note } },
      { timestamps: false },
    );
    await dropGiftPhoto(gift.photoId);
    await audit(auth(res).user, "gift.photo_removed", `gift ${gift._id.toString()}`);
    res.status(204).end();
  });

  router.delete("/gifts/:id/flag", async (req, res) => {
    const gift = await Gift.findByIdAndUpdate(
      requireId(req.params.id),
      { $set: { flagNote: null } },
      { timestamps: false },
    );
    if (!gift) throw notFound("We couldn't find that gift.");
    res.status(204).end();
  });

  return router;
}

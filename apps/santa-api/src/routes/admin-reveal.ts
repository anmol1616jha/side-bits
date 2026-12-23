import { randomInt } from "node:crypto";
import { Router } from "express";
import {
  liveRevealOpen,
  receivedGiftsVisible,
  revealStepSchema,
  type RevealAction,
} from "@side-bits/santa-shared";
import { z } from "zod";
import { auth } from "../middleware/auth.ts";
import { Assignment } from "../models/assignment.ts";
import { Gift } from "../models/gift.ts";
import { Participant } from "../models/participant.ts";
import { RecipientReveal, RevealStage } from "../models/reveal.ts";
import { audit } from "../services/audit.ts";
import { linkPreview } from "../services/link-preview.ts";
import { getEventInfo, getEventState } from "../services/event-settings.ts";
import {
  consoleState,
  getStage,
  nextAction,
  orderedGiftsFor,
  receivedGifts,
} from "../services/reveal.ts";
import { HttpError } from "../utils/http-error.ts";
import { parseBody } from "../utils/validate.ts";

const selectSchema = z.object({
  recipientId: z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .optional(),
  // Who the console thinks is on stage. A stale tab or a double press must not swap people mid-reveal.
  onStage: z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .nullable()
    .optional(),
});
const stepSchema = z.object({ expect: revealStepSchema });
const PLAYERS = { active: true, participates: true };

const sameAction = (a: RevealAction, b: RevealAction) => JSON.stringify(a) === JSON.stringify(b);

async function assertOpen() {
  if (!liveRevealOpen(await getEventState())) {
    throw new HttpError(
      403,
      "The live reveal hasn't started yet. You can pin the phase in Event settings to rehearse.",
    );
  }
}

async function nameOf(id: unknown): Promise<string> {
  const p = await Participant.findById(id, { displayName: 1, email: 1 }).lean();
  return p ? p.displayName || p.email : "unknown";
}

/** HR's live reveal console. Every action is stored and audited, so a refresh resumes exactly. */
export function adminRevealRouter({ siteOrigins }: { siteOrigins: readonly string[] }) {
  const router = Router();

  /**
   * The stage's preview of a gift once its card is open: frame or rich card (see link-preview).
   * Only opened gifts, so it can't be used to peek ahead or to fetch arbitrary addresses.
   */
  router.get("/reveal/gifts/:id/preview", async (req, res) => {
    await assertOpen();
    const id = String(req.params.id);
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(404, "Gift not found.");
    const gift = await Gift.findOne({ _id: id, giftRevealedAt: { $ne: null } }, { url: 1 }).lean();
    // Photo gifts have no link; the stage shows the photo itself.
    if (!gift?.url) throw new HttpError(404, "Gift not found.");
    res.set("Cache-Control", "private, max-age=600");
    res.json(await linkPreview(gift.url, siteOrigins));
  });

  router.get("/reveal", async (_req, res) => {
    res.json(await consoleState(liveRevealOpen(await getEventState())));
  });

  /** Puts a recipient in the spotlight: the one asked for, or a random unrevealed one. */
  router.post("/reveal/select", async (req, res) => {
    await assertOpen();
    const { recipientId, onStage } = parseBody(selectSchema, req.body ?? {});
    const revealed = new Set(
      (await RecipientReveal.find({ status: "revealed" }).lean()).map((r) =>
        r.recipientId.toString(),
      ),
    );
    const stage = await getStage();
    const currentId = stage.currentRecipientId?.toString() ?? null;
    if (onStage !== undefined && onStage !== currentId) {
      res.status(409).json({
        error: "The stage changed in another window. Showing the latest.",
        state: await consoleState(true),
      });
      return;
    }
    let chosen = recipientId;
    if (chosen) {
      if (revealed.has(chosen)) throw new HttpError(409, "That person has already been revealed.");
      if (!(await Participant.exists({ _id: chosen, ...PLAYERS })))
        throw new HttpError(404, "We couldn't find that person.");
    } else {
      const people = await Participant.find(PLAYERS, { _id: 1 }).lean();
      let candidates = people.map((p) => p._id.toString()).filter((id) => !revealed.has(id));
      // Prefer someone new over whoever is already on stage.
      if (candidates.length > 1) candidates = candidates.filter((id) => id !== currentId);
      if (candidates.length === 0) throw new HttpError(409, "Everyone has been revealed! 🎉");
      chosen = candidates[randomInt(candidates.length)]!;
    }
    await RevealStage.updateOne({ key: "main" }, { $set: { currentRecipientId: chosen } });
    await audit(
      auth(res).user,
      recipientId ? "reveal.selected_manual" : "reveal.selected_random",
      await nameOf(chosen),
    );
    res.json(await consoleState(true));
  });

  /** "Reveal later": off the stage and back into the pool, keeping anything already opened. */
  router.post("/reveal/skip", async (_req, res) => {
    await assertOpen();
    const stage = await getStage();
    const currentId = stage.currentRecipientId;
    if (!currentId) throw new HttpError(409, "Nobody is on stage.");
    await RevealStage.updateOne({ key: "main" }, { $set: { currentRecipientId: null } });
    await audit(auth(res).user, "reveal.skipped", await nameOf(currentId));
    res.json(await consoleState(true));
  });

  /** Everything someone received, with senders: for HR to look back during the reveal. */
  router.get("/reveal/recipient/:id", async (req, res) => {
    await assertOpen();
    const id = String(req.params.id);
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(404, "We couldn't find that person.");
    const gifts = await receivedGifts(id);
    if (!gifts) throw new HttpError(404, "We couldn't find that person.");
    res.json(gifts);
  });

  /**
   * Performs the next step. The console sends the step it expects; if that's no longer the next
   * step (a double click, or a second HR tab), nothing happens and the fresh state comes back.
   */
  router.post("/reveal/step", async (req, res) => {
    await assertOpen();
    const { expect } = parseBody(stepSchema, req.body);
    const stage = await getStage();
    const recipientId = stage.currentRecipientId;
    if (!recipientId) throw new HttpError(409, "Nobody is on stage.");
    const gifts = await orderedGiftsFor(recipientId);
    const isRevealed = Boolean(await RecipientReveal.exists({ recipientId, status: "revealed" }));
    const next = nextAction(gifts, isRevealed);
    if (!sameAction(next, expect)) {
      res
        .status(409)
        .json({ error: "That step was already done.", state: await consoleState(true) });
      return;
    }

    const now = new Date();
    const groupIds = (group: number) => gifts.filter((g) => g.group === group).map((g) => g._id);
    if (next.type === "open_group") {
      // Every card opens unsigned; HR unmasks the sender with a separate press.
      const { modifiedCount } = await Gift.updateMany(
        { _id: { $in: groupIds(next.group) }, giftRevealedAt: null },
        { $set: { giftRevealedAt: now } },
      );
      if (modifiedCount === 0) throw new HttpError(409, "Those gifts were already opened.");
      await audit(
        auth(res).user,
        "reveal.gift_opened",
        `${await nameOf(recipientId)}: card ${next.group + 1}`,
      );
    } else if (next.type === "reveal_sender") {
      const senderId = gifts.find((g) => g.group === next.group)!.senderId;
      await Gift.updateMany(
        { _id: { $in: groupIds(next.group) }, senderRevealedAt: null },
        { $set: { senderRevealedAt: now } },
      );
      await audit(
        auth(res).user,
        "reveal.sender_revealed",
        `${await nameOf(recipientId)}: from ${await nameOf(senderId)}`,
      );
    }
    // When nothing is left, the recipient is done and leaves the random pool.
    const after = nextAction(await orderedGiftsFor(recipientId), false);
    if (after.type === "finish" && !isRevealed) {
      await RecipientReveal.updateOne(
        { recipientId },
        { $set: { status: "revealed" } },
        { upsert: true },
      );
      await audit(auth(res).user, "reveal.recipient_done", await nameOf(recipientId));
    }
    res.json(await consoleState(true));
  });

  /** Full archive with names, once everything is public. */
  router.get("/export", async (_req, res) => {
    const info = await getEventInfo();
    if (!receivedGiftsVisible(info.state))
      throw new HttpError(403, "The archive opens after the public reveal.");
    const [people, gifts, assignments] = await Promise.all([
      Participant.find(
        {},
        { email: 1, displayName: 1, role: 1, participates: 1, active: 1, description: 1 },
      ).lean(),
      Gift.find().sort({ createdAt: 1 }).lean(),
      Assignment.find().lean(),
    ]);
    const name = new Map(people.map((p) => [p._id.toString(), p.displayName || p.email]));
    await audit(auth(res).user, "event.exported");
    res.setHeader("Content-Disposition", 'attachment; filename="secret-santa-archive.json"');
    res.json({
      event: info.settings.eventName,
      exportedAt: new Date().toISOString(),
      participants: people.map((p) => ({
        name: p.displayName,
        email: p.email,
        role: p.role,
        inExchange: p.participates,
        active: p.active,
        about: p.description,
      })),
      assignments: assignments.map((a) => ({
        santa: name.get(a.santaId.toString()),
        recipient: name.get(a.recipientId.toString()),
      })),
      gifts: gifts.map((g) => ({
        kind: g.kind,
        from: name.get(g.senderId.toString()),
        to: name.get(g.recipientId.toString()),
        url: g.url,
        type: g.photoId ? "photo" : "link",
        message: g.message,
        sentAt: (g.createdAt as Date).toISOString(),
      })),
    });
  });

  return router;
}

import type { Types } from "mongoose";
import type {
  ReceivedGifts,
  RevealAction,
  RevealConsoleState,
  RevealedSender,
  RevealPoolStatus,
  StageGift,
} from "@side-bits/santa-shared";
import { Gift } from "../models/gift.ts";
import { Participant, type ParticipantFields } from "../models/participant.ts";
import { RecipientReveal, RevealStage } from "../models/reveal.ts";
import { toPublicProfile } from "./serialize.ts";

const PLAYERS = { active: true, participates: true };

interface GiftRow {
  _id: Types.ObjectId;
  senderId: Types.ObjectId;
  kind: string;
  url: string;
  photoId?: Types.ObjectId | null;
  message: string;
  createdAt?: Date;
  giftRevealedAt?: Date | null;
  senderRevealedAt?: Date | null;
}

export interface OrderedGift extends GiftRow {
  group: number;
}

/**
 * A recipient's gifts in reveal order, one group (one card) per sender. The Secret Santa's group
 * leads, main gift first then any extras they also sent; the room guesses who it is. Other senders
 * follow, ordered by their first gift. Every sender stays hidden until HR unmasks them.
 */
export async function orderedGiftsFor(
  recipientId: Types.ObjectId | string,
): Promise<OrderedGift[]> {
  const gifts = (await Gift.find({ recipientId })
    .sort({ createdAt: 1, _id: 1 })
    .lean()) as GiftRow[];
  const bySender = new Map<string, GiftRow[]>();
  for (const gift of gifts) {
    const key = gift.senderId.toString();
    bySender.set(key, [...(bySender.get(key) ?? []), gift]);
  }
  const groups = [...bySender.values()].map((list) =>
    [...list].sort((a, b) => (a.kind === "main" ? -1 : b.kind === "main" ? 1 : 0)),
  );
  groups.sort((a, b) => {
    const aMain = a.some((g) => g.kind === "main");
    const bMain = b.some((g) => g.kind === "main");
    if (aMain !== bMain) return aMain ? -1 : 1;
    return (a[0]!.createdAt?.getTime() ?? 0) - (b[0]!.createdAt?.getTime() ?? 0);
  });
  return groups.flatMap((list, group) => list.map((gift) => ({ ...gift, group })));
}

/** The one correct next step for HR, derived from what's stored. */
export function nextAction(gifts: OrderedGift[], recipientRevealed: boolean): RevealAction {
  const groupCount = gifts.reduce((max, g) => Math.max(max, g.group + 1), 0);
  for (let group = 0; group < groupCount; group++) {
    const inGroup = gifts.filter((g) => g.group === group);
    if (inGroup.some((g) => !g.giftRevealedAt)) return { type: "open_group", group };
    if (inGroup.some((g) => !g.senderRevealedAt)) return { type: "reveal_sender", group };
  }
  return recipientRevealed ? { type: "none" } : { type: "finish" };
}

async function senderLookup(ids: string[]): Promise<Map<string, RevealedSender>> {
  const people = await Participant.find(
    { _id: { $in: ids } },
    { displayName: 1, avatarId: 1 },
  ).lean();
  return new Map(
    people.map((p) => [
      p._id.toString(),
      {
        id: p._id.toString(),
        displayName: p.displayName || "A colleague",
        avatarId: p.avatarId ?? null,
      },
    ]),
  );
}

export async function getStage() {
  return (
    (await RevealStage.findOne({ key: "main" })) ??
    (await RevealStage.findOneAndUpdate(
      { key: "main" },
      { $setOnInsert: { key: "main" } },
      { upsert: true, returnDocument: "after" },
    ))!
  );
}

export async function consoleState(open: boolean): Promise<RevealConsoleState> {
  const [people, statuses, stage] = await Promise.all([
    Participant.find(PLAYERS).collation({ locale: "en" }).sort({ displayName: 1 }).lean(),
    RecipientReveal.find().lean(),
    getStage(),
  ]);
  const statusOf = new Map(statuses.map((s) => [s.recipientId.toString(), s.status]));
  const currentId = stage.currentRecipientId?.toString() ?? null;

  const pool = people.map((p) => {
    const id = p._id.toString();
    const status: RevealPoolStatus =
      statusOf.get(id) === "revealed" ? "revealed" : id === currentId ? "current" : "waiting";
    return { id, displayName: p.displayName, avatarId: p.avatarId ?? null, status };
  });

  let current: RevealConsoleState["current"] = null;
  const recipient = currentId ? people.find((p) => p._id.toString() === currentId) : undefined;
  // Gift details stay on the server until the live reveal is on.
  if (recipient && open) {
    const gifts = await orderedGiftsFor(recipient._id);
    const senders = await senderLookup(gifts.map((g) => g.senderId.toString()));
    // HR sees everything once the live reveal is on; the flags say what the screen may show yet.
    const stageGifts: StageGift[] = gifts.map((g) => ({
      id: g._id.toString(),
      kind: g.kind as StageGift["kind"],
      group: g.group,
      opened: Boolean(g.giftRevealedAt),
      senderRevealed: Boolean(g.senderRevealedAt),
      url: g.url,
      photo: Boolean(g.photoId),
      message: g.message,
      sender: senders.get(g.senderId.toString()) ?? {
        id: g.senderId.toString(),
        displayName: "A colleague",
        avatarId: null,
      },
    }));
    current = {
      recipient: toPublicProfile(recipient as ParticipantFields),
      gifts: stageGifts,
      next: nextAction(gifts, statusOf.get(currentId!) === "revealed"),
    };
  }
  return { pool, current, open };
}

/** Everything someone received, grouped by sender, Secret Santa first. For after the public reveal. */
export async function receivedGifts(recipientId: string): Promise<ReceivedGifts | null> {
  const recipient = await Participant.findOne({ _id: recipientId, ...PLAYERS }).lean();
  if (!recipient) return null;
  const gifts = await orderedGiftsFor(recipientId);
  const senders = await senderLookup(gifts.map((g) => g.senderId.toString()));
  const groups: ReceivedGifts["groups"] = [];
  for (const gift of gifts) {
    const group = (groups[gift.group] ??= {
      sender: senders.get(gift.senderId.toString()) ?? {
        id: "",
        displayName: "A colleague",
        avatarId: null,
      },
      gifts: [],
    });
    group.gifts.push({
      id: gift._id.toString(),
      kind: gift.kind as "main" | "additional",
      url: gift.url,
      photo: Boolean(gift.photoId),
      message: gift.message,
    });
  }
  return { recipient: toPublicProfile(recipient as ParticipantFields), groups };
}

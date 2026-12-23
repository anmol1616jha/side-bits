import type { Types } from "mongoose";
import type { AssignmentView, SentGift } from "@side-bits/santa-shared";
import { assignmentsVisible, type EventInfo } from "@side-bits/santa-shared";
import { Assignment } from "../models/assignment.ts";
import { Participant, type ParticipantFields } from "../models/participant.ts";
import { toPublicProfile } from "./serialize.ts";

export async function assignmentFor(santaId: Types.ObjectId) {
  return Assignment.findOne({ santaId });
}

/** What a Santa may know about their own match right now. */
export async function assignmentView(
  santaId: Types.ObjectId,
  info: EventInfo,
): Promise<AssignmentView> {
  const revealAt = info.settings.assignmentRevealAt;
  const assignment = await assignmentFor(santaId);
  if (!assignment) return { status: "pending", revealAt, recipient: null, openedAt: null };
  if (!assignmentsVisible(info.state))
    return { status: "sealed", revealAt, recipient: null, openedAt: null };
  const recipient = await Participant.findById(assignment.recipientId).lean();
  return {
    status: "ready",
    revealAt,
    recipient: recipient ? toPublicProfile(recipient as ParticipantFields) : null,
    openedAt: assignment.openedAt ? assignment.openedAt.toISOString() : null,
  };
}

interface GiftLike {
  _id: Types.ObjectId;
  kind: string;
  recipientId: Types.ObjectId;
  url: string;
  photoId?: Types.ObjectId | null;
  message: string;
  flagNote?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

/** Gifts as their sender sees them, with recipient names filled in. */
export async function toSentGifts(gifts: GiftLike[]): Promise<SentGift[]> {
  const ids = [...new Set(gifts.map((g) => g.recipientId.toString()))];
  const people = await Participant.find({ _id: { $in: ids } }, { displayName: 1 }).lean();
  const names = new Map(people.map((p) => [p._id.toString(), p.displayName]));
  return gifts.map((g) => ({
    id: g._id.toString(),
    kind: g.kind as SentGift["kind"],
    recipientId: g.recipientId.toString(),
    recipientName: names.get(g.recipientId.toString()) || "A colleague",
    url: g.url,
    photo: Boolean(g.photoId),
    message: g.message,
    createdAt: (g.createdAt ?? new Date(0)).toISOString(),
    updatedAt: (g.updatedAt ?? new Date(0)).toISOString(),
    flagNote: g.flagNote ?? null,
  }));
}

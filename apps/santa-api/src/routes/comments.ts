import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { Types } from "mongoose";
import {
  commentInputSchema,
  commentsOpen,
  isAtLeast,
  type PersonComments,
  type PhotoComment as PhotoCommentView,
} from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { Participant } from "../models/participant.ts";
import { Photo } from "../models/photo.ts";
import { PhotoComment } from "../models/photo-comment.ts";
import { audit } from "../services/audit.ts";
import { getEventState } from "../services/event-settings.ts";
import { HttpError, forbidden, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

/** Same rule as the directory: only people in the exchange have a public profile. */
const VISIBLE = { active: true, participates: true };

type CommentDoc = {
  _id: Types.ObjectId;
  photoId: Types.ObjectId;
  authorId: Types.ObjectId;
  text: string;
  createdAt: Date;
  editedAt?: Date | null;
};
type Author = { _id: Types.ObjectId; displayName: string; avatarId?: number | null };

function toView(c: CommentDoc, author: Author, viewerId: Types.ObjectId): PhotoCommentView {
  return {
    id: c._id.toString(),
    photoId: c.photoId.toString(),
    author: {
      id: author._id.toString(),
      displayName: author.displayName,
      avatarId: author.avatarId ?? null,
    },
    text: c.text,
    createdAt: c.createdAt.toISOString(),
    editedAt: c.editedAt ? c.editedAt.toISOString() : null,
    mine: c.authorId.equals(viewerId),
  };
}

async function assertCanWrite(role: string) {
  if (role === "admin") throw forbidden("HR accounts can read comments but not write them.");
  if (!commentsOpen(await getEventState())) {
    throw new HttpError(403, "Comments are closed now. They stay here as a memory.");
  }
}

/** Loads a comment written by the signed-in person; anyone else's looks missing. */
async function findOwnComment(id: unknown, authorId: Types.ObjectId) {
  const comment = await PhotoComment.findOne({ _id: requireId(id), authorId });
  if (!comment) throw notFound("We couldn't find that comment.");
  return comment;
}

/** Everyone reads, participants write and edit or delete their own. */
export function commentsRouter() {
  const router = Router();

  const writeLimit = rateLimit({
    windowMs: 10 * 60_000,
    limit: 40,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => `comments:${auth(res).user._id.toString()}`,
    message: { error: "That's a lot of comments! Take a short break and try again soon." },
  });

  router.get("/participants/:id/comments", async (req, res) => {
    const { user } = auth(res);
    const state = await getEventState();
    if (user.role !== "admin" && !isAtLeast(state, "PROFILE_ONBOARDING")) {
      throw new HttpError(403, "Comments open with the colleague directory.");
    }
    const person = await Participant.findOne({ _id: requireId(req.params.id), ...VISIBLE }).lean();
    if (!person) throw notFound("We couldn't find that colleague.");

    const comments = await PhotoComment.find({
      ownerId: person._id,
      photoId: { $in: person.photoIds },
    })
      .sort({ createdAt: 1 })
      .lean();
    // Comments by switched-off accounts are hidden, not deleted: switching back brings them back.
    const authors = await Participant.find(
      { _id: { $in: [...new Set(comments.map((c) => c.authorId.toString()))] }, active: true },
      { displayName: 1, avatarId: 1 },
    ).lean();
    const byId = new Map(authors.map((a) => [a._id.toString(), a as Author]));

    const byPhoto: Record<string, PhotoCommentView[]> = {};
    for (const photoId of person.photoIds) byPhoto[photoId.toString()] = [];
    for (const c of comments) {
      const author = byId.get(c.authorId.toString());
      if (author) byPhoto[c.photoId.toString()]?.push(toView(c, author, user._id));
    }

    const open = commentsOpen(state);
    const body: PersonComments = {
      open,
      canComment: open && user.role !== "admin",
      canModerate: user.role === "admin",
      byPhoto,
    };
    res.json(body);
  });

  router.post("/photos/:photoId/comments", writeLimit, async (req, res) => {
    const { user } = auth(res);
    await assertCanWrite(user.role);
    const { text } = parseBody(commentInputSchema, req.body);
    const photo = await Photo.findById(requireId(req.params.photoId), { ownerId: 1 }).lean();
    const owner = photo
      ? await Participant.exists({ _id: photo.ownerId, photoIds: photo._id, ...VISIBLE })
      : null;
    if (!photo || !owner) throw notFound("That photo isn't there any more.");

    const comment = await PhotoComment.create({
      photoId: photo._id,
      ownerId: photo.ownerId,
      authorId: user._id,
      text,
    });
    res.status(201).json(toView(comment, user, user._id));
  });

  router.patch("/comments/:id", writeLimit, async (req, res) => {
    const { user } = auth(res);
    await assertCanWrite(user.role);
    const { text } = parseBody(commentInputSchema, req.body);
    const comment = await findOwnComment(req.params.id, user._id);
    if (comment.text !== text) {
      comment.text = text;
      comment.editedAt = new Date();
      await comment.save();
    }
    res.json(toView(comment, user, user._id));
  });

  router.delete("/comments/:id", async (req, res) => {
    const { user } = auth(res);
    await assertCanWrite(user.role);
    const comment = await findOwnComment(req.params.id, user._id);
    await comment.deleteOne();
    res.status(204).end();
  });

  return router;
}

/** HR can take down any comment, at any time. */
export function adminCommentsRouter() {
  const router = Router();

  router.delete("/comments/:id", async (req, res) => {
    const comment = await PhotoComment.findById(requireId(req.params.id));
    if (!comment) throw notFound("That comment is already gone.");
    const [author, owner] = await Promise.all([
      Participant.findById(comment.authorId, { email: 1 }).lean(),
      Participant.findById(comment.ownerId, { email: 1 }).lean(),
    ]);
    await comment.deleteOne();
    await audit(
      auth(res).user,
      "comment.removed",
      `${author?.email ?? "unknown"} on ${owner?.email ?? "unknown"}'s photo: "${comment.text.slice(0, 120)}"`,
    );
    res.status(204).end();
  });

  return router;
}

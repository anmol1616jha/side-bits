import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { Session } from "../models/session.ts";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(participantId: Types.ObjectId, ttlHours: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ttlHours * 3_600_000);
  await Session.create({ tokenHash: hashToken(token), participantId, expiresAt });
  return { token, expiresAt };
}

export async function findSession(token: string) {
  return Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
}

export async function deleteSession(token: string): Promise<void> {
  await Session.deleteOne({ tokenHash: hashToken(token) });
}

export async function deleteSessionsFor(participantId: Types.ObjectId | string): Promise<void> {
  await Session.deleteMany({ participantId });
}

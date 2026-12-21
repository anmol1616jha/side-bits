import type { NextFunction, Request, Response } from "express";
import { Participant, type ParticipantDoc } from "../models/participant.ts";
import { findSession } from "../services/sessions.ts";
import { forbidden, unauthorized } from "../utils/http-error.ts";

interface AuthLocals {
  user: ParticipantDoc;
  token: string;
}

export function bearerToken(req: Request): string | null {
  const header = req.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(header);
  return match?.[1] ?? null;
}

/** Loads the signed-in participant or answers 401. Roles always come from the database. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) throw unauthorized();
  const session = await findSession(token);
  if (!session) throw unauthorized();
  const user = await Participant.findById(session.participantId);
  if (!user || !user.active) throw unauthorized();
  res.locals.auth = { user, token } satisfies AuthLocals;
  next();
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (auth(res).user.role !== "admin") throw forbidden();
  next();
}

export function auth(res: Response): AuthLocals {
  const value = res.locals.auth as AuthLocals | undefined;
  if (!value) throw unauthorized();
  return value;
}

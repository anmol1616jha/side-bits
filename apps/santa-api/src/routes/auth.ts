import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { changePasswordSchema, loginSchema, type LoginResponse } from "@side-bits/santa-shared";
import { auth, requireAuth } from "../middleware/auth.ts";
import { Participant } from "../models/participant.ts";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../services/passwords.ts";
import { serializeMe } from "./me.ts";
import { createSession, deleteSession, deleteSessionsFor } from "../services/sessions.ts";
import { HttpError } from "../utils/http-error.ts";
import { parseBody } from "../utils/validate.ts";

const LOGIN_FAILED = "That email and password don't match. Check with HR if you're stuck.";

export function authRouter(options: { sessionTtlHours: number }) {
  const router = Router();

  // The whole office may share one IP, so the tight limit is per email address.
  const perEmail = rateLimit({
    windowMs: 15 * 60_000,
    limit: 10,
    // Only failed attempts count, so people who log in often aren't locked out.
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) =>
      `email:${String(req.body?.email ?? "")
        .trim()
        .toLowerCase()}`,
    message: { error: "Too many attempts. Please wait 15 minutes and try again." },
  });
  const perIp = rateLimit({
    windowMs: 15 * 60_000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please wait a few minutes and try again." },
  });

  router.post("/login", perIp, perEmail, async (req, res) => {
    const { email, password } = parseBody(loginSchema, req.body);
    const user = await Participant.findOne({ email });
    // Always run bcrypt so unknown emails take as long as wrong passwords.
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, LOGIN_FAILED);
    if (!user.active) throw new HttpError(403, "Your account is switched off. Please contact HR.");

    const { token, expiresAt } = await createSession(user._id, options.sessionTtlHours);
    user.lastLoginAt = new Date();
    await user.save();
    const body: LoginResponse = {
      token,
      expiresAt: expiresAt.toISOString(),
      me: await serializeMe(user),
    };
    res.json(body);
  });

  router.post("/logout", requireAuth, async (_req, res) => {
    await deleteSession(auth(res).token);
    res.status(204).end();
  });

  router.post("/change-password", requireAuth, perIp, async (req, res) => {
    const { currentPassword, newPassword } = parseBody(changePasswordSchema, req.body);
    const { user } = auth(res);
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new HttpError(400, "Your current password isn't right.");
    }
    user.passwordHash = await hashPassword(newPassword);
    await user.save();
    // Sign out every other browser; keep this one.
    await deleteSessionsFor(user._id);
    const fresh = await createSession(user._id, options.sessionTtlHours);
    res.json({ token: fresh.token, expiresAt: fresh.expiresAt.toISOString() });
  });

  return router;
}

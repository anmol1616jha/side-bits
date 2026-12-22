import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  carnivalFinishSchema,
  carnivalOpen,
  isCarnivalGame,
  type CarnivalGame,
} from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { getEventState } from "../services/event-settings.ts";
import { audit } from "../services/audit.ts";
import { carnivalBoards, finishRun, removeScore, startRun } from "../services/carnival.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

function requireGame(value: unknown): CarnivalGame {
  if (!isCarnivalGame(value)) throw notFound("We couldn't find that game.");
  return value;
}

async function assertOpen() {
  if (!carnivalOpen(await getEventState())) {
    throw new HttpError(403, "The carnival has closed for the year. The scores are final!");
  }
}

/** The Christmas Carnival: start a game, hand in a score, read the boards. */
export function carnivalRouter() {
  const router = Router();

  // A round lasts under a minute; this only stops a script from hammering the boards.
  const playLimit = rateLimit({
    windowMs: 10 * 60_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => `carnival:${auth(res).user._id.toString()}`,
    message: { error: "You've played a lot of rounds! Have a hot chocolate and come back soon." },
  });

  router.get("/carnival", async (_req, res) => {
    const open = carnivalOpen(await getEventState());
    res.json(await carnivalBoards(auth(res).user._id, open));
  });

  router.post("/carnival/:game/start", playLimit, async (req, res) => {
    const game = requireGame(req.params.game);
    await assertOpen();
    res.status(201).json(await startRun(auth(res).user._id, game));
  });

  router.post("/carnival/:game/finish", async (req, res) => {
    const game = requireGame(req.params.game);
    await assertOpen();
    const input = parseBody(carnivalFinishSchema, req.body);
    res.json(await finishRun(auth(res).user, game, input));
  });

  return router;
}

/** HR can take a score off a board (for example one that looks wrong). */
export function adminCarnivalRouter() {
  const router = Router();

  router.delete("/carnival/:game/:participantId", async (req, res) => {
    const game = requireGame(req.params.game);
    const participantId = requireId(req.params.participantId);
    const removed = await removeScore(game, participantId);
    if (!removed) throw notFound("That score is already gone.");
    await audit(auth(res).user, "carnival.score_removed", `${game}: ${participantId}`);
    res.status(204).end();
  });

  return router;
}

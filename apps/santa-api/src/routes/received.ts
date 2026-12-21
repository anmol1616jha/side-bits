import { Router } from "express";
import { memoryWallOpen, receivedGiftsVisible } from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { getEventState } from "../services/event-settings.ts";
import { receivedGifts } from "../services/reveal.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";

/** Gifts with their senders: never before the public reveal, whatever the client asks. */
export function receivedRouter() {
  const router = Router();

  router.get("/gifts/received", async (_req, res) => {
    if (!receivedGiftsVisible(await getEventState())) {
      throw new HttpError(403, "Your gifts are wrapped tight. Come back during the reveal!");
    }
    const result = await receivedGifts(auth(res).user._id.toString());
    if (!result) throw notFound();
    res.json(result);
  });

  router.get("/memory/:id", async (req, res) => {
    if (!memoryWallOpen(await getEventState()))
      throw new HttpError(403, "The memory wall opens after the reveal.");
    const result = await receivedGifts(requireId(req.params.id));
    if (!result) throw notFound("We couldn't find that colleague.");
    res.json(result);
  });

  return router;
}

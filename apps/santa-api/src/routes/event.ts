import { Router } from "express";
import { getEventInfo } from "../services/event-settings.ts";

/** Public: the landing page shows the dates before anyone logs in. Holds nothing private. */
export function eventRouter() {
  const router = Router();
  router.get("/", async (_req, res) => {
    res.json(await getEventInfo());
  });
  return router;
}

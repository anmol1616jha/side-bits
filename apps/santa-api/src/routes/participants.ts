import { Router } from "express";
import { isAtLeast, type CommunityStats } from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { Participant, isProfileComplete, type ParticipantFields } from "../models/participant.ts";
import { Photo } from "../models/photo.ts";
import { getEventState } from "../services/event-settings.ts";
import { toPublicProfile } from "../services/serialize.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";

const VISIBLE = { active: true, participates: true };

/** The directory opens with the profile phase; HR can always look. */
async function assertDirectoryOpen(role: string) {
  if (role === "admin") return;
  if (!isAtLeast(await getEventState(), "PROFILE_ONBOARDING")) {
    throw new HttpError(
      403,
      "The colleague directory opens on Monday. Finish your own profile meanwhile!",
    );
  }
}

export function participantsRouter() {
  const router = Router();

  // Alphabetical on purpose: never sorted by anything that could become a leaderboard.
  router.get("/participants", async (_req, res) => {
    await assertDirectoryOpen(auth(res).user.role);
    const people = await Participant.find(VISIBLE)
      .collation({ locale: "en" })
      .sort({ displayName: 1 })
      .lean();
    res.json(people.map((p) => toPublicProfile(p as ParticipantFields)));
  });

  router.get("/participants/:id", async (req, res) => {
    await assertDirectoryOpen(auth(res).user.role);
    const person = await Participant.findOne({ _id: requireId(req.params.id), ...VISIBLE }).lean();
    if (!person) throw notFound("We couldn't find that colleague.");
    res.json(toPublicProfile(person as ParticipantFields));
  });

  router.get("/community", async (_req, res) => {
    const people = await Participant.find(VISIBLE).lean();
    const stats: CommunityStats = {
      participants: people.length,
      profilesComplete: people.filter((p) => isProfileComplete(p as ParticipantFields)).length,
    };
    res.json(stats);
  });

  router.get("/photos/:id", async (req, res) => {
    const { user } = auth(res);
    const photo = await Photo.findById(requireId(req.params.id));
    if (!photo) throw notFound();
    const own = photo.ownerId.equals(user._id);
    if (!own) {
      await assertDirectoryOpen(user.role);
      const owner = await Participant.exists({ _id: photo.ownerId, ...VISIBLE });
      if (!owner && user.role !== "admin") throw notFound();
    }
    res.set("Content-Type", photo.mime);
    res.set("Cache-Control", "private, max-age=86400, immutable");
    res.send(photo.data);
  });

  return router;
}

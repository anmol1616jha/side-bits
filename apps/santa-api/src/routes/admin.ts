import { Router } from "express";
import {
  addParticipantsSchema,
  adminParticipantUpdateSchema,
  eventSettingsUpdateSchema,
  TIMELINE_FIELDS,
  type AddParticipantsResponse,
  type AdminOverview,
  type AuditEntry,
  type IssuedCredential,
} from "@side-bits/santa-shared";
import { auth } from "../middleware/auth.ts";
import { AuditLog } from "../models/audit-log.ts";
import { Participant, isProfileComplete, type ParticipantFields } from "../models/participant.ts";
import { audit } from "../services/audit.ts";
import { getEventInfo, updateEventSettings } from "../services/event-settings.ts";
import { generatePassword, hashPassword } from "../services/passwords.ts";
import { toAdminRow } from "../services/serialize.ts";
import { deleteSessionsFor } from "../services/sessions.ts";
import { HttpError, notFound } from "../utils/http-error.ts";
import { requireId } from "../utils/ids.ts";
import { parseBody } from "../utils/validate.ts";

export function adminRouter() {
  const router = Router();

  router.get("/overview", async (_req, res) => {
    const people = (await Participant.find().lean()) as ParticipantFields[];
    const players = people.filter((p) => p.active && p.participates);
    const overview: AdminOverview = {
      participants: players.length,
      admins: people.filter((p) => p.role === "admin").length,
      inactive: people.filter((p) => !p.active).length,
      profilesComplete: players.filter(isProfileComplete).length,
      neverLoggedIn: players.filter((p) => !p.lastLoginAt).length,
    };
    res.json(overview);
  });

  router.get("/participants", async (_req, res) => {
    const people = await Participant.find().collation({ locale: "en" }).sort({ email: 1 }).lean();
    res.json(people.map((p) => toAdminRow(p as ParticipantFields & { createdAt: Date })));
  });

  /** Adds emails to the allowlist and returns each new person's password once, for HR to hand out. */
  router.post("/participants", async (req, res) => {
    const { entries } = parseBody(addParticipantsSchema, req.body);
    const result: AddParticipantsResponse = { created: [], skipped: [] };
    const seen = new Set<string>();
    for (const entry of entries) {
      if (seen.has(entry.email)) {
        result.skipped.push({ email: entry.email, reason: "Listed twice" });
        continue;
      }
      seen.add(entry.email);
      if (await Participant.exists({ email: entry.email })) {
        result.skipped.push({ email: entry.email, reason: "Already added" });
        continue;
      }
      const password = generatePassword();
      const displayName = entry.displayName ?? "";
      await Participant.create({
        email: entry.email,
        displayName,
        passwordHash: await hashPassword(password),
      });
      result.created.push({ email: entry.email, displayName, password } satisfies IssuedCredential);
    }
    await audit(
      auth(res).user,
      "participants.added",
      `${result.created.length} added, ${result.skipped.length} skipped`,
    );
    res.status(201).json(result);
  });

  router.patch("/participants/:id", async (req, res) => {
    const update = parseBody(adminParticipantUpdateSchema, req.body);
    const { user } = auth(res);
    const person = await Participant.findById(requireId(req.params.id));
    if (!person) throw notFound("We couldn't find that participant.");
    const isSelf = person._id.equals(user._id);
    if (isSelf && (update.role === "participant" || update.active === false)) {
      throw new HttpError(400, "You can't remove your own admin access or switch yourself off.");
    }
    person.set(update);
    await person.save();
    if (update.active === false) await deleteSessionsFor(person._id);
    await audit(user, "participant.updated", `${person.email}: ${JSON.stringify(update)}`);
    res.json(toAdminRow(person.toObject() as ParticipantFields & { createdAt: Date }));
  });

  router.post("/participants/:id/reset-password", async (req, res) => {
    const person = await Participant.findById(requireId(req.params.id));
    if (!person) throw notFound("We couldn't find that participant.");
    const password = generatePassword();
    person.passwordHash = await hashPassword(password);
    await person.save();
    await deleteSessionsFor(person._id);
    await audit(auth(res).user, "participant.password_reset", person.email);
    const credential: IssuedCredential = {
      email: person.email,
      displayName: person.displayName,
      password,
    };
    res.json(credential);
  });

  router.get("/event", async (_req, res) => {
    res.json(await getEventInfo());
  });

  router.put("/event", async (req, res) => {
    const update = parseBody(eventSettingsUpdateSchema, req.body);
    const current = (await getEventInfo()).settings;
    const merged = { ...current, ...update };
    // Each step of the timeline must come after the one before it.
    for (let i = 1; i < TIMELINE_FIELDS.length; i++) {
      const previous = TIMELINE_FIELDS[i - 1]!;
      const field = TIMELINE_FIELDS[i]!;
      if (new Date(merged[field]) < new Date(merged[previous])) {
        throw new HttpError(400, `"${field}" can't be earlier than "${previous}".`);
      }
    }
    await updateEventSettings(update);
    await audit(auth(res).user, "event.updated", Object.keys(update).join(", "));
    res.json(await getEventInfo());
  });

  router.get("/audit", async (_req, res) => {
    const entries = await AuditLog.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json(
      entries.map((e): AuditEntry => ({
        id: e._id.toString(),
        actorName: e.actorName,
        action: e.action,
        detail: e.detail ?? "",
        createdAt: (e.createdAt as Date).toISOString(),
      })),
    );
  });

  return router;
}

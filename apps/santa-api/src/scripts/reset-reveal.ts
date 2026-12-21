/**
 * Clears the live reveal's progress (opened cards, unmasked Santas, who's on stage, who's done),
 * keeping everything else: people, profiles, the draw and every gift. For after a rehearsal.
 *   yarn workspace @side-bits/santa-api reset-reveal --yes
 * Needs MONGODB_URI (from .env or the environment).
 */
/* eslint-disable no-console -- command-line output */
import mongoose from "mongoose";
import { readEnv } from "../config/env.ts";
import { Gift } from "../models/gift.ts";
import { RecipientReveal, RevealStage } from "../models/reveal.ts";

if (!process.argv.includes("--yes")) {
  console.error("This clears all reveal progress. Run again with --yes to go ahead.");
  process.exit(1);
}

await mongoose.connect(readEnv().mongoUri);
const gifts = await Gift.updateMany({}, { $set: { giftRevealedAt: null, senderRevealedAt: null } });
const done = await RecipientReveal.deleteMany({});
await RevealStage.updateMany({}, { $set: { currentRecipientId: null } });
console.log(
  `Reveal reset: ${gifts.modifiedCount} gifts wrapped again, ${done.deletedCount} people back in the pool, stage cleared.`,
);
await mongoose.disconnect();

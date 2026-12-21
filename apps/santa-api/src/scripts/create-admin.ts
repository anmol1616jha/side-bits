/**
 * Creates the first HR admin, or resets an existing account to admin with a new password.
 *   yarn workspace @side-bits/santa-api create-admin hr@company.com "HR Team" [--participates]
 * Prints the password once. Needs MONGODB_URI (from .env or the environment).
 */
/* eslint-disable no-console -- command-line and start-up output */
import mongoose from "mongoose";
import { emailSchema } from "@side-bits/santa-shared";
import { readEnv } from "../config/env.ts";
import { Participant } from "../models/participant.ts";
import { generatePassword, hashPassword } from "../services/passwords.ts";

const [rawEmail, name = "", ...flags] = process.argv.slice(2);
const parsed = emailSchema.safeParse(rawEmail ?? "");
if (!parsed.success) {
  console.error('Usage: create-admin <email> "<display name>" [--participates]');
  process.exit(1);
}
const email = parsed.data;
const participates = flags.includes("--participates");

await mongoose.connect(readEnv().mongoUri);
const password = generatePassword();
const passwordHash = await hashPassword(password);
await Participant.findOneAndUpdate(
  { email },
  {
    $set: { role: "admin", active: true, passwordHash, participates },
    $setOnInsert: { email, displayName: name },
  },
  { upsert: true },
);
console.log(`Admin ready: ${email}`);
console.log(`Password:    ${password}`);
console.log(
  participates
    ? "This admin is in the gift exchange."
    : "This admin runs the event but isn't in the gift exchange.",
);
await mongoose.disconnect();

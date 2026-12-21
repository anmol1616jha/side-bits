/**
 * Runs the API against a throwaway in-memory MongoDB, with demo accounts, for local work
 * before Atlas is set up. Everything is lost when it stops. The demo password is new on each run
 * and printed at start-up; set DEMO_PASSWORD to choose one.
 * SNAPSHOT=<file> starts from an EJSON export of an earlier run (database → collection → docs)
 * instead of the demo accounts, so a restart can keep test data.
 */
/* eslint-disable no-console -- command-line and start-up output */
import { MongoMemoryServer } from "mongodb-memory-server";
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import { createApp } from "../app.ts";
import { Participant } from "../models/participant.ts";
import { generatePassword, hashPassword } from "../services/passwords.ts";

const mongo = await MongoMemoryServer.create();
await mongoose.connect(mongo.getUri());

// A fresh password for the demo accounts on every run (printed below); none is kept in the code.
const password = process.env.DEMO_PASSWORD || generatePassword();
const snapshot = process.env.SNAPSHOT;
if (snapshot) {
  const data = mongoose.mongo.BSON.EJSON.parse(readFileSync(snapshot, "utf8")) as Record<
    string,
    Record<string, mongoose.mongo.Document[]>
  >;
  const collections = Object.values(data)[0] ?? {};
  for (const [name, docs] of Object.entries(collections)) {
    if (docs.length) await mongoose.connection.db!.collection(name).insertMany(docs);
  }
  console.log(`Loaded ${snapshot}: ${Object.keys(collections).join(", ")}`);
} else {
  const passwordHash = await hashPassword(password);
  await Participant.create({
    email: "hr@example.com",
    displayName: "HR Elf",
    role: "admin",
    participates: false,
    passwordHash,
  });
  const names = ["Asha Rao", "Ben Thomas", "Chitra Iyer", "Dev Mehta", "Esha Kapoor", "Farhan Ali"];
  for (const [i, displayName] of names.entries()) {
    await Participant.create({
      email: `user${i + 1}@example.com`,
      displayName,
      passwordHash,
      avatarId: i * 7,
    });
  }
}

const port = Number(process.env.PORT ?? 4000);
const origins = (process.env.ALLOWED_ORIGINS ?? "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());
createApp({ allowedOrigins: origins, sessionTtlHours: 168 }).listen(port, () => {
  console.log(`Secret Santa API (in-memory) on http://localhost:${port}`);
  if (!snapshot) {
    console.log(`Log in as hr@example.com or user1..6@example.com with password: ${password}`);
  }
});

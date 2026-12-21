import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { Participant } from "../src/models/participant.ts";
import { generatePassword, hashPassword } from "../src/services/passwords.ts";

/** Every test account's password: random per run, so no password lives in the code. */
export const PASSWORD = generatePassword();
let mongo: MongoMemoryServer | undefined;

export async function startDb() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}

export async function stopDb() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export async function resetDb() {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export const app = createApp({ allowedOrigins: ["http://localhost:3000"], sessionTtlHours: 1 });

export async function makeUser(email: string, extra: Record<string, unknown> = {}) {
  return Participant.create({
    email,
    displayName: email.split("@")[0],
    passwordHash: await hashPassword(PASSWORD),
    ...extra,
  });
}

export async function login(email: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
  if (res.status !== 200)
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token as string;
}

// A tiny valid PNG (1×1).
export const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/* eslint-disable no-console -- start-up output */
import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { readEnv } from "./config/env.ts";

const env = readEnv();
await mongoose.connect(env.mongoUri);
const app = createApp(env);
const server = app.listen(env.port, () => {
  console.log(`Secret Santa API listening on port ${env.port}`);
});

async function shutdown() {
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

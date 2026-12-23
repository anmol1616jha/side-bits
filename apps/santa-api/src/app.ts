import cors from "cors";
import express from "express";
import helmet from "helmet";
import type { Env } from "./config/env.ts";
import { requireAdmin, requireAuth } from "./middleware/auth.ts";
import { errorHandler, notFoundHandler } from "./middleware/errors.ts";
import { adminRouter } from "./routes/admin.ts";
import { adminGiftsRouter } from "./routes/admin-gifts.ts";
import { adminRevealRouter } from "./routes/admin-reveal.ts";
import { adminCarnivalRouter, carnivalRouter } from "./routes/carnival.ts";
import { adminCommentsRouter, commentsRouter } from "./routes/comments.ts";
import { authRouter } from "./routes/auth.ts";
import { eventRouter } from "./routes/event.ts";
import { giftsRouter } from "./routes/gifts.ts";
import { receivedRouter } from "./routes/received.ts";
import { meRouter } from "./routes/me.ts";
import { participantsRouter } from "./routes/participants.ts";

export function createApp(env: Pick<Env, "allowedOrigins" | "sessionTtlHours">) {
  const app = express();
  // Render sits behind one proxy; this lets rate limits see real client IPs.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  // Photos are fetched by the site on another origin, so allow cross-origin reads; auth still applies.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: env.allowedOrigins,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Authorization", "Content-Type"],
      maxAge: 600,
    }),
  );
  // Photo uploads are base64 JSON; everything else stays small.
  app.use("/api/me/photos", express.json({ limit: "2.2mb" }));
  // A gift can carry one photo, so these two get the same allowance.
  app.use(["/api/gifts/main", "/api/gifts/additional"], express.json({ limit: "2.2mb" }));
  app.use(express.json({ limit: "200kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/api/event", eventRouter());
  app.use("/api/auth", authRouter({ sessionTtlHours: env.sessionTtlHours }));
  app.use("/api/me", requireAuth, meRouter());
  app.use(
    "/api/admin",
    requireAuth,
    requireAdmin,
    adminRouter(),
    adminGiftsRouter(),
    adminRevealRouter({ siteOrigins: env.allowedOrigins }),
    adminCarnivalRouter(),
    adminCommentsRouter(),
  );
  app.use(
    "/api",
    requireAuth,
    participantsRouter(),
    giftsRouter(),
    receivedRouter(),
    carnivalRouter(),
    commentsRouter(),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

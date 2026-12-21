/** Server-only configuration, read once at start-up. Secrets never leave this process. */

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export interface Env {
  mongoUri: string;
  allowedOrigins: string[];
  port: number;
  sessionTtlHours: number;
  isProduction: boolean;
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const mongoUri = source.MONGODB_URI ?? "";
  if (!mongoUri)
    throw new Error("MONGODB_URI is not set. Copy .env.example to .env and fill it in.");
  return {
    mongoUri,
    allowedOrigins: list(source.ALLOWED_ORIGINS ?? "http://localhost:3000"),
    port: Number(source.PORT ?? 4000),
    sessionTtlHours: Number(source.SESSION_TTL_HOURS ?? 168),
    isProduction: source.NODE_ENV === "production",
  };
}

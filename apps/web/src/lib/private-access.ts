import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Password gate for private projects. Server-only: it reads the password from
 * the environment, and node:crypto keeps it out of client bundles.
 *
 * The password lives in PRIVATE_TOOLS_PASSWORD. After a correct entry the
 * browser gets an httpOnly cookie holding an HMAC derived from the password,
 * never the password itself. Changing the password invalidates every cookie.
 * With no password set, private projects stay locked for everyone.
 */
export const PRIVATE_ACCESS_COOKIE = "side-bits-private";
const COOKIE_PATH = "/private";
const ACCESS_DAYS = 30;
const TOKEN_LABEL = "side-bits:private-projects:v1";

function configuredPassword(): string | null {
  return process.env.PRIVATE_TOOLS_PASSWORD?.trim() || null;
}

/** Constant-time string comparison; hashing first makes the lengths equal. */
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export function accessToken(password: string): string {
  return createHmac("sha256", password).update(TOKEN_LABEL).digest("base64url");
}

export function isPrivateAccessConfigured(): boolean {
  return configuredPassword() !== null;
}

export function isCorrectPassword(attempt: string): boolean {
  const password = configuredPassword();
  return password !== null && safeEqual(attempt, password);
}

export function isValidAccessToken(token: string | undefined): boolean {
  const password = configuredPassword();
  return password !== null && token !== undefined && safeEqual(token, accessToken(password));
}

/** For Server Components: has this visitor unlocked private projects? */
export async function hasPrivateAccess(): Promise<boolean> {
  const cookieStore = await cookies();
  return isValidAccessToken(cookieStore.get(PRIVATE_ACCESS_COOKIE)?.value);
}

/** For Server Functions only: remember that this visitor entered the password. */
export async function grantPrivateAccess(): Promise<void> {
  const password = configuredPassword();
  if (!password) throw new Error("PRIVATE_TOOLS_PASSWORD is not set.");
  const cookieStore = await cookies();
  cookieStore.set(PRIVATE_ACCESS_COOKIE, accessToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: ACCESS_DAYS * 24 * 60 * 60,
  });
}

/**
 * Where to go after unlocking. Only the private listing or a private project
 * path is allowed, so the unlock page cannot redirect visitors to another site.
 */
export function safeUnlockDestination(next: unknown): string | null {
  return typeof next === "string" && /^\/private(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(next)
    ? next
    : null;
}

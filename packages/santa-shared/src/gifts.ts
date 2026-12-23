import { z } from "zod";
import { isAtLeast, type EventSettings, type EventState } from "./event.ts";
import { photoUploadSchema } from "./schemas.ts";

export const GIFT_KINDS = ["main", "additional"] as const;
export type GiftKind = (typeof GIFT_KINDS)[number];

/** Hard ceiling; the event's own `messageCharacterLimit` is usually lower and is checked too. */
export const MAX_GIFT_MESSAGE = 2000;
export const MAX_GIFT_URL = 2000;
/** The visible pile stops growing here, so it can't turn into a leaderboard. */
export const MAX_PILE_BOXES = 12;

const PRIVATE_HOST =
  /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|\[.*\])$/i;

/**
 * Turns what someone pasted into a safe absolute http(s) URL, or explains why not.
 * "youtube.com/watch?v=x" gains https://; javascript:, data:, file: and local addresses are refused.
 */
export function normalizeGiftUrl(
  input: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Paste a link to your gift." };
  if (trimmed.length > MAX_GIFT_URL) return { ok: false, error: "That link is too long." };
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: "Only web links starting with http:// or https:// can be gifts." };
  }
  let url: URL;
  try {
    url = new URL(hasScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, error: "That doesn't look like a web link." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Only web links starting with http:// or https:// can be gifts." };
  }
  if (!url.hostname.includes(".") || PRIVATE_HOST.test(url.hostname)) {
    return { ok: false, error: "Use a public web link that your colleague can open." };
  }
  if (url.username || url.password)
    return { ok: false, error: "Links can't contain a username or password." };
  return { ok: true, url: url.toString() };
}

export const giftUrlSchema = z.string().transform((value, ctx) => {
  const result = normalizeGiftUrl(value);
  if (!result.ok) {
    ctx.addIssue({ code: "custom", message: result.error });
    return z.NEVER;
  }
  return result.url;
});

/** Plain text only; control characters (other than line breaks and tabs) are dropped. */
export const giftMessageSchema = z
  .string()
  // eslint-disable-next-line no-control-regex -- stripping control characters on purpose
  .transform((value) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
  .pipe(z.string().min(1, "Write a short message to go with your gift.").max(MAX_GIFT_MESSAGE));

/** Photo gifts a person may have at once (main and extras together), to keep storage bounded. */
export const MAX_PHOTO_GIFTS = 10;

/**
 * What's inside a wrap: a link or one photo, never both. `keepPhoto` re-saves the main gift's
 * current photo with a new message, so the picture isn't uploaded again.
 */
const giftContentFields = {
  url: giftUrlSchema.optional(),
  photo: photoUploadSchema.shape.dataUrl.optional(),
  keepPhoto: z.literal(true).optional(),
  message: giftMessageSchema,
};

function oneContent(
  value: { url?: string; photo?: string; keepPhoto?: true },
  ctx: z.RefinementCtx,
) {
  const count = [value.url, value.photo, value.keepPhoto].filter((v) => v !== undefined).length;
  if (count !== 1) {
    ctx.addIssue({ code: "custom", message: "Add either a link or one photo to your gift." });
  }
}

export const mainGiftSchema = z.object(giftContentFields).superRefine(oneContent);
export const additionalGiftSchema = z
  .object({
    recipientId: z.string().regex(/^[a-f0-9]{24}$/i, "Choose who the gift is for."),
    ...giftContentFields,
    keepPhoto: z.undefined().optional(),
  })
  .superRefine(oneContent);

export const giftPhotoRemoveSchema = z.object({
  note: z
    .string()
    .trim()
    .max(200)
    .default("HR removed the photo from this gift. Please add a different photo or a link."),
});

export const giftFlagSchema = z.object({
  note: z
    .string()
    .trim()
    .max(200)
    .default("HR couldn't open this link. Please check it or paste a new one."),
});

export type GiftLinkType = "video" | "music" | "image" | "document" | "game" | "link";

/** A friendly label for the card, guessed from the address. Purely cosmetic. */
export function giftLinkType(url: string): GiftLinkType {
  let host = "";
  let path = "";
  try {
    const parsed = new URL(url);
    host = parsed.hostname.replace(/^www\./, "");
    path = parsed.pathname.toLowerCase();
  } catch {
    return "link";
  }
  if (
    /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|netflix\.com|primevideo\.com|hotstar\.com|twitch\.tv)$/.test(
      host,
    )
  )
    return "video";
  if (
    /(^|\.)(spotify\.com|music\.apple\.com|soundcloud\.com|gaana\.com|jiosaavn\.com|music\.youtube\.com)$/.test(
      host,
    )
  )
    return "music";
  if (
    /\.(png|jpe?g|gif|webp|svg)$/.test(path) ||
    /(^|\.)(imgur\.com|giphy\.com|unsplash\.com|pinterest\.com)$/.test(host)
  )
    return "image";
  if (
    /\.(pdf|docx?|pptx?)$/.test(path) ||
    /(^|\.)(docs\.google\.com|medium\.com|substack\.com|notion\.site)$/.test(host)
  )
    return "document";
  if (/(^|\.)(store\.steampowered\.com|itch\.io|chess\.com|lichess\.org)$/.test(host))
    return "game";
  return "link";
}

export const GIFT_TYPE_LABELS: Record<GiftLinkType, string> = {
  video: "Something to watch",
  music: "Something to listen to",
  image: "Something to look at",
  document: "Something to read",
  game: "Something to play",
  link: "A little surprise",
};

type Timing = Pick<EventSettings, "mainGiftCutoffAt" | "allowAdditionalGifts" | "stateOverride">;

/** Santas see their match once assignments are out. */
export function assignmentsVisible(state: EventState): boolean {
  return isAtLeast(state, "ASSIGNMENTS_OPEN");
}

/** Main gifts can be saved and edited from gift submission until the cutoff. */
export function canEditMainGift(state: EventState, settings: Timing, now = new Date()): boolean {
  if (!isAtLeast(state, "GIFT_SUBMISSION") || isAtLeast(state, "LIVE_REVEAL")) return false;
  // A phase pinned by HR wins over the clock.
  return settings.stateOverride !== null || now < new Date(settings.mainGiftCutoffAt);
}

export function canSendAdditionalGifts(state: EventState, settings: Timing): boolean {
  return (
    settings.allowAdditionalGifts &&
    isAtLeast(state, "ADDITIONAL_GIFTS") &&
    !isAtLeast(state, "LIVE_REVEAL")
  );
}

/** Participants may see their own gifts and senders from the public reveal. */
export function receivedGiftsVisible(state: EventState): boolean {
  return isAtLeast(state, "PUBLIC_REVEAL");
}

/** Everyone's gifts and senders, on the memory wall. */
export function memoryWallOpen(state: EventState): boolean {
  return isAtLeast(state, "MEMORY_READ_ONLY");
}

export function liveRevealOpen(state: EventState): boolean {
  return isAtLeast(state, "LIVE_REVEAL");
}

export const revealStepSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("open_group"), group: z.number().int().min(0) }),
  z.object({ type: z.literal("reveal_sender"), group: z.number().int().min(0) }),
  z.object({ type: z.literal("finish") }),
]);

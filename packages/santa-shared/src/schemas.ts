import { z } from "zod";
import { EVENT_STATES } from "./event.ts";
import { isValidTimeZone } from "./time.ts";

export const AVATAR_COUNT = 50;
export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 4;
/** Decoded size cap per photo. The browser shrinks photos well below this before upload. */
export const MAX_PHOTO_BYTES = 1_500_000;
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MIN_PASSWORD_LENGTH = 8;

export const LIMITS = {
  displayName: 40,
  description: 300,
  prompt: 120,
} as const;

export const PROFILE_PROMPTS = [
  { key: "interests", label: "Things I'm into", placeholder: "Board games, trekking, bad puns" },
  { key: "comfortMovie", label: "Comfort movie", placeholder: "Home Alone, every December" },
  { key: "comfortSong", label: "Comfort song", placeholder: "The one I sing in the shower" },
  { key: "comfortFood", label: "Comfort food", placeholder: "Rajma chawal, extra pickle" },
  { key: "unknownFact", label: "Something you don't know about me", placeholder: "I once…" },
] as const;
export type PromptKey = (typeof PROFILE_PROMPTS)[number]["key"];

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address." }));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(200),
});

const promptText = z.string().trim().max(LIMITS.prompt);

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1, "Add your name.").max(LIMITS.displayName),
  description: z.string().trim().max(LIMITS.description),
  avatarId: z
    .number()
    .int()
    .min(0)
    .max(AVATAR_COUNT - 1)
    .nullable(),
  prompts: z.object({
    interests: promptText,
    comfortMovie: promptText,
    comfortSong: promptText,
    comfortFood: promptText,
    unknownFact: promptText,
  }),
});
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

export const photoUploadSchema = z.object({
  /** A `data:image/...;base64,` URL. Type and size are checked again on the decoded bytes. */
  dataUrl: z
    .string()
    .max(Math.ceil((MAX_PHOTO_BYTES * 4) / 3) + 100)
    .regex(
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      "Upload a JPEG, PNG or WebP image.",
    ),
});

export const addParticipantsSchema = z.object({
  entries: z
    .array(
      z.object({
        email: emailSchema,
        displayName: z.string().trim().max(LIMITS.displayName).optional(),
      }),
    )
    .min(1)
    .max(300),
});

export const ROLES = ["participant", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const adminParticipantUpdateSchema = z
  .object({
    displayName: z.string().trim().min(1).max(LIMITS.displayName),
    role: z.enum(ROLES),
    participates: z.boolean(),
    active: z.boolean(),
  })
  .partial();

const isoDate = z.iso.datetime({ offset: true });

export const eventSettingsUpdateSchema = z
  .object({
    eventName: z.string().trim().min(1).max(80),
    timezone: z.string().refine(isValidTimeZone, "Unknown time zone."),
    profileOpenAt: isoDate,
    assignmentRevealAt: isoDate,
    giftSubmissionOpenAt: isoDate,
    additionalGiftsOpenAt: isoDate,
    liveRevealAt: isoDate,
    publicRevealAt: isoDate,
    readOnlyAt: isoDate,
    mainGiftCutoffAt: isoDate,
    messageCharacterLimit: z.number().int().min(50).max(2000),
    allowAdditionalGifts: z.boolean(),
    stateOverride: z.enum(EVENT_STATES).nullable(),
  })
  .partial();
export type EventSettingsUpdate = z.infer<typeof eventSettingsUpdateSchema>;

/** First problem in a Zod error, phrased for people. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Something in that request wasn't valid.";
  const where = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
  return `${where}${issue.message}`;
}

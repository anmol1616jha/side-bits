import { z } from "zod";
import { isAtLeast, type EventState } from "./event.ts";

/**
 * Comments on profile photos. Shared so the site and the API agree on the limits and the window.
 */

export const COMMENT_MAX_LENGTH = 400;

/**
 * Comments can be written once the directory opens and until memory mode starts.
 * After that they stay readable but frozen.
 */
export function commentsOpen(state: EventState): boolean {
  return isAtLeast(state, "PROFILE_ONBOARDING") && !isAtLeast(state, "MEMORY_READ_ONLY");
}

export const commentInputSchema = z.object({
  text: z
    .string()
    .trim()
    // No walls of blank lines.
    .transform((text) => text.replace(/\n{3,}/g, "\n\n"))
    .pipe(
      z
        .string()
        .min(1, "Write something first.")
        .max(COMMENT_MAX_LENGTH, `Keep it under ${COMMENT_MAX_LENGTH} characters.`),
    ),
});
export type CommentInput = z.infer<typeof commentInputSchema>;

export interface PhotoComment {
  id: string;
  photoId: string;
  author: { id: string; displayName: string; avatarId: number | null };
  text: string;
  createdAt: string;
  /** Set when the author changed the text after posting. */
  editedAt: string | null;
  /** Written by the signed-in person, so they can edit or delete it. */
  mine: boolean;
}

/** All comments on one person's photos, oldest first within each photo. */
export interface PersonComments {
  open: boolean;
  /** False for HR accounts and once comments have frozen. */
  canComment: boolean;
  /** True for HR, who can remove any comment. */
  canModerate: boolean;
  byPhoto: Record<string, PhotoComment[]>;
}

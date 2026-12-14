"use server";

import { setTimeout as wait } from "node:timers/promises";
import { redirect } from "next/navigation";
import { PRIVATE_INDEX_PATH } from "@/lib/registry";
import {
  grantPrivateAccess,
  isCorrectPassword,
  isPrivateAccessConfigured,
  safeUnlockDestination,
} from "@/lib/private-access";

export interface UnlockState {
  error: string | null;
}

export async function unlock(_previous: UnlockState, formData: FormData): Promise<UnlockState> {
  if (!isPrivateAccessConfigured()) {
    return { error: "Private projects aren't set up on this server." };
  }

  const attempt = formData.get("password");
  if (typeof attempt !== "string" || !isCorrectPassword(attempt)) {
    // A short pause slows down guessing.
    await wait(750);
    return { error: "That password didn't work. Try again." };
  }

  await grantPrivateAccess();
  redirect(safeUnlockDestination(formData.get("next")) ?? PRIVATE_INDEX_PATH);
}

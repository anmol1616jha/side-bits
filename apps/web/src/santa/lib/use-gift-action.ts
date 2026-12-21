"use client";

import { useCallback, useEffect, useState } from "react";
import {
  canEditMainGift,
  canSendAdditionalGifts,
  type AssignmentView,
} from "@side-bits/santa-shared";
import { api } from "./api";
import { useSession } from "./session";

export interface GiftAction {
  href: string;
  label: string;
  main: boolean;
}

/**
 * What the signed-in person can gift to someone right now, if anything: their Secret Santa gift
 * (only to their own match) or a signed extra gift (to anyone else). Used on the Colleagues pages.
 */
export function useGiftAction(): (personId: string) => GiftAction | null {
  const { me, event } = useSession();
  const [match, setMatch] = useState<string | null>(null);

  useEffect(() => {
    if (!me?.participates) return;
    api<AssignmentView>("/api/assignments/me")
      .then((view) => setMatch(view.openedAt ? (view.recipient?.id ?? null) : null))
      .catch(() => undefined);
  }, [me?.participates]);

  return useCallback(
    (personId: string) => {
      if (!me?.participates || !event || personId === me.id) return null;
      const href = `/santa/gifts?to=${personId}`;
      if (personId === match && canEditMainGift(event.state, event.settings)) {
        return { href, label: "⭐ Wrap their Secret Santa gift", main: true };
      }
      if (canSendAdditionalGifts(event.state, event.settings)) {
        return { href, label: "🎁 Send a gift", main: false };
      }
      return null;
    },
    [me, event, match],
  );
}

"use client";

import { useEffect, useState } from "react";
import type { GiftPiles } from "@side-bits/santa-shared";
import { api } from "./api";

export function useGiftPiles(): GiftPiles {
  const [piles, setPiles] = useState<GiftPiles>({});
  useEffect(() => {
    api<GiftPiles>("/api/gift-piles")
      .then(setPiles)
      .catch(() => undefined);
  }, []);
  return piles;
}

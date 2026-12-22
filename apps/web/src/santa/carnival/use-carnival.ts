"use client";

import { useCallback, useEffect, useState } from "react";
import type { CarnivalBoards } from "@side-bits/santa-shared";
import { ApiError, api } from "../lib/api";

const POLL_MS = 8_000;

/** The live boards, refreshed every few seconds while the tab is visible and nobody is mid-game. */
export function useCarnivalBoards(paused: boolean) {
  const [data, setData] = useState<CarnivalBoards | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      api<CarnivalBoards>("/api/carnival").then(
        (boards) => {
          setData(boards);
          setError(null);
        },
        (err: unknown) =>
          setError(err instanceof ApiError ? err.message : "Couldn't load the scoreboard."),
      ),
    [],
  );

  useEffect(() => {
    if (paused) return;
    void refresh();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [paused, refresh]);

  return { data, error, refresh };
}

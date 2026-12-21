"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RevealConsoleState } from "@side-bits/santa-shared";
import { ApiError, api, send } from "./api";

/**
 * The live reveal as the server has it, for HR's two reveal pages. Every action is stored on the
 * server, so a refresh or a second window (a projector tab, a co-host) picks up the same moment;
 * a second window refreshes every few seconds.
 */
export function useRevealConsole() {
  const [state, setState] = useState<RevealConsoleState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    const load = () =>
      api<RevealConsoleState>("/api/admin/reveal").then(
        (fresh) => {
          if (!busyRef.current) setState(fresh);
        },
        (err: unknown) => setError(err instanceof ApiError ? err.message : "Couldn't load."),
      );
    load();
    const id = window.setInterval(() => {
      if (!busyRef.current && !document.hidden) load();
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  /** Runs one action. Returns the new state, or null (with `error` set) when it didn't happen. */
  const call = useCallback(
    async (path: string, body?: unknown): Promise<RevealConsoleState | null> => {
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const next = await api<RevealConsoleState>(path, send("POST", body ?? {}));
        setState(next);
        return next;
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
        // A double click or second window: pick up the server's state.
        api<RevealConsoleState>("/api/admin/reveal").then(setState, () => undefined);
        return null;
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [],
  );

  // Every select says who this window thinks is on stage, so a stale window can't swap them.
  const onStage = state?.current?.recipient.id ?? null;

  return { state, error, busy, call, onStage };
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { EventInfo, LoginResponse, Me } from "@side-bits/santa-shared";
import { api, getToken, onSlowChange, send, setToken, setUnauthorizedHandler } from "./api";

interface SessionValue {
  /** `undefined` while we're still checking a saved login. */
  me: Me | null | undefined;
  event: EventInfo | null;
  serverWaking: boolean;
  login: (email: string, password: string) => Promise<Me>;
  logout: () => Promise<void>;
  setMe: (me: Me) => void;
  refreshEvent: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [serverWaking, setServerWaking] = useState(false);

  const refreshEvent = useCallback(() => api<EventInfo>("/api/event").then(setEvent), []);

  useEffect(() => onSlowChange(setServerWaking), []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setMe(null);
      // The entrance already has a login form (behind its curtain): stay there.
      const path = window.location.pathname.replace(/\/$/, "");
      if (path !== "/santa" && path !== "/santa/login") router.replace("/santa/login");
    });
    return () => setUnauthorizedHandler(undefined);
  }, [router]);

  useEffect(() => {
    refreshEvent().catch(() => undefined);
    const restore = async () => (getToken() ? api<Me>("/api/me") : null);
    restore()
      .then(setMe)
      .catch(() => setMe(null));
  }, [refreshEvent]);

  // Keep the phase current if the page stays open across a milestone.
  useEffect(() => {
    const id = setInterval(() => refreshEvent().catch(() => undefined), 5 * 60_000);
    return () => clearInterval(id);
  }, [refreshEvent]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api<LoginResponse>("/api/auth/login", send("POST", { email, password }));
    setToken(result.token);
    setMe(result.me);
    return result.me;
  }, []);

  const logout = useCallback(async () => {
    await api("/api/auth/logout", send("POST")).catch(() => undefined);
    setToken(null);
    setMe(null);
    router.replace("/santa");
  }, [router]);

  const value = useMemo(
    () => ({ me, event, serverWaking, login, logout, setMe, refreshEvent }),
    [me, event, serverWaking, login, logout, refreshEvent],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}

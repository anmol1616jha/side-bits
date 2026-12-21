"use client";

import { useState, type FormEvent } from "react";
import { MIN_PASSWORD_LENGTH } from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { ApiError, api, send, setToken } from "../lib/api";
import { useSession } from "../lib/session";

export function AccountPage() {
  return (
    <AppShell>
      <Account />
    </AppShell>
  );
}

function Account() {
  const { me } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      setStatus({ ok: false, text: "The new passwords don't match." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const result = await api<{ token: string }>(
        "/api/auth/change-password",
        send("POST", { currentPassword: current, newPassword: next }),
      );
      setToken(result.token);
      setCurrent("");
      setNext("");
      setConfirm("");
      setStatus({ ok: true, text: "Password changed. Other browsers have been logged out." });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof ApiError ? err.message : "Couldn't change your password.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid place-items-center pt-8">
      <form onSubmit={submit} className="santa-card w-full max-w-md space-y-4 p-8">
        <h1 className="santa-display text-3xl font-semibold text-(--santa-berry)">Your account</h1>
        <p className="santa-muted text-sm">Logged in as {me?.email}</p>
        <div>
          <label htmlFor="current" className="santa-label">
            Current password
          </label>
          <input
            id="current"
            type="password"
            autoComplete="current-password"
            className="santa-field"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="new" className="santa-label">
            New password
          </label>
          <input
            id="new"
            type="password"
            autoComplete="new-password"
            className="santa-field"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <p className="santa-muted mt-1 text-xs">At least {MIN_PASSWORD_LENGTH} characters.</p>
        </div>
        <div>
          <label htmlFor="confirm" className="santa-label">
            New password again
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            className="santa-field"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {status && (
          <p
            role={status.ok ? "status" : "alert"}
            className={`text-sm font-semibold ${status.ok ? "text-(--santa-berry)" : "text-(--santa-cranberry)"}`}
          >
            {status.text}
          </p>
        )}
        <button
          type="submit"
          className="santa-btn santa-btn-primary w-full"
          disabled={busy || !current || next.length < MIN_PASSWORD_LENGTH}
        >
          {busy ? "Changing…" : "Change password"}
        </button>
      </form>
    </div>
  );
}

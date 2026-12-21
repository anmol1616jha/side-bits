"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "../lib/api";
import { useSession } from "../lib/session";

export function LoginForm({ next }: { next: string }) {
  const { login } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      router.replace(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="santa-label">
          Work email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="santa-field"
        />
      </div>
      <div>
        <label htmlFor="password" className="santa-label">
          Password from HR
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="santa-field"
        />
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-(--santa-red)/10 px-4 py-3 text-sm font-semibold text-(--santa-cranberry)"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        className="santa-btn santa-btn-primary w-full"
        disabled={busy || !email || !password}
      >
        {busy ? "Checking the nice list…" : "Step into christmas village"}
      </button>
    </form>
  );
}

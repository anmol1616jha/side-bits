"use client";

import { useActionState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button, StatusMessage } from "@side-bits/ui";
import { unlock } from "./actions";
import type { UnlockState } from "./actions";

const initialState: UnlockState = { error: null };

export function UnlockForm({ next }: { next: string | null }) {
  const [state, formAction, pending] = useActionState(unlock, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div>
        <label htmlFor="unlock-password" className="mb-2 block font-medium">
          Password
        </label>
        {/* Field border uses text-muted, matching SearchInput: the default border token is too faint. */}
        <input
          id="unlock-password"
          name="password"
          type="password"
          required
          autoFocus
          autoComplete="current-password"
          aria-invalid={state.error ? true : undefined}
          aria-describedby={state.error ? "unlock-error" : undefined}
          className="min-h-11 w-full rounded-sm border border-text-muted bg-surface px-3 py-2 text-text"
        />
      </div>
      {state.error ? (
        <div id="unlock-error">
          <StatusMessage tone="danger" live="assertive">
            {state.error}
          </StatusMessage>
        </div>
      ) : null}
      <Button type="submit" disabled={pending}>
        <LockKeyhole aria-hidden="true" className="size-5" strokeWidth={1.75} />
        {pending ? "Checking…" : "Unlock"}
      </Button>
    </form>
  );
}

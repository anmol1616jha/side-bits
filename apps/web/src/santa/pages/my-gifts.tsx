"use client";

import { useEffect, useState } from "react";
import { formatEventTime, receivedGiftsVisible, type ReceivedGifts } from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Confetti } from "../components/confetti";
import { ReceivedGiftsView } from "../components/received-gifts";
import { ApiError, api } from "../lib/api";
import { useSession } from "../lib/session";

export function MyGiftsPage() {
  return (
    <AppShell>
      <MyGifts />
    </AppShell>
  );
}

function MyGifts() {
  const { event } = useSession();
  const open = event ? receivedGiftsVisible(event.state) : false;
  const [data, setData] = useState<ReceivedGifts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    if (!open) return;
    api<ReceivedGifts>("/api/gifts/received").then(
      (result) => {
        setData(result);
        if (result.groups.length > 0) setBurst(Date.now());
      },
      (err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Couldn't unwrap your gifts."),
    );
  }, [open]);

  if (!event) return null;
  if (!open) {
    return (
      <div className="santa-card mx-auto mt-10 max-w-lg p-8 text-center">
        <p className="text-5xl" aria-hidden="true">
          🎁
        </p>
        <h1 className="santa-display mt-3 text-3xl font-semibold text-(--santa-berry)">
          Your gifts are wrapped tight
        </h1>
        <p className="santa-muted mt-2">
          They unwrap for everyone at{" "}
          {formatEventTime(event.settings.publicRevealAt, event.settings.timezone)}, after the live
          reveal.
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-5xl pt-2 pb-8">
      <Confetti burst={burst} />
      <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">Under My Tree</h1>
      <p className="mt-1 mb-6 text-(--santa-ice)/85">Every gift you received, and who sent it.</p>
      {error && (
        <p role="alert" className="santa-card p-5 font-semibold">
          {error}
        </p>
      )}
      {!data && !error && (
        <p role="status" className="text-(--santa-ice)">
          Unwrapping…
        </p>
      )}
      {data && <ReceivedGiftsView data={data} own />}
    </div>
  );
}

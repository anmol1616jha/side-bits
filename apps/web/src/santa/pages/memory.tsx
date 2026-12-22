"use client";

import { useEffect, useState } from "react";
import {
  formatEventTime,
  memoryWallOpen,
  type PublicProfile,
  type ReceivedGifts,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { CarnivalChampions } from "../carnival/champions";
import { Avatar } from "../components/avatar";
import { ReceivedGiftsView } from "../components/received-gifts";
import { ApiError, api } from "../lib/api";
import { useSession } from "../lib/session";

export function MemoryPage() {
  return (
    <AppShell>
      <MemoryWall />
    </AppShell>
  );
}

/** The read-only archive: everyone, and every gift they received, with senders. */
function MemoryWall() {
  const { event } = useSession();
  const open = event ? memoryWallOpen(event.state) : false;
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [gifts, setGifts] = useState<Record<string, ReceivedGifts>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api<PublicProfile[]>("/api/participants").then(
      (list) => {
        setPeople(list);
        setSelected((current) => current ?? list[0]?.id ?? null);
      },
      (err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Couldn't open the memory wall."),
    );
  }, [open]);

  useEffect(() => {
    if (!selected || gifts[selected]) return;
    api<ReceivedGifts>(`/api/memory/${selected}`).then(
      (data) => setGifts((all) => ({ ...all, [selected]: data })),
      (err: unknown) =>
        setError(err instanceof ApiError ? err.message : "Couldn't load those gifts."),
    );
  }, [selected, gifts]);

  if (!event) return null;
  if (!open) {
    return (
      <div className="santa-card mx-auto mt-10 max-w-lg p-8 text-center">
        <h1 className="santa-display text-3xl font-semibold text-(--santa-berry)">
          The memory wall isn&apos;t up yet
        </h1>
        <p className="santa-muted mt-2">
          It opens {formatEventTime(event.settings.readOnlyAt, event.settings.timezone)}, after the
          reveal.
        </p>
      </div>
    );
  }

  const current = selected ? gifts[selected] : undefined;
  return (
    <div className="pt-2">
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">Memory Lane</h1>
          <p className="mt-1 text-(--santa-ice)/85">
            The Christmas village is closed for the year. Browse everyone&apos;s gifts and the notes
            that came with them.
          </p>
        </div>
        <CarnivalChampions />
      </div>
      {error && (
        <p role="alert" className="santa-card mt-4 p-4 font-semibold">
          {error}
        </p>
      )}
      <div className="mt-5 grid h-[calc(100dvh-14rem)] min-h-[28rem] grid-cols-[16rem_minmax(0,1fr)] gap-6">
        <ul className="santa-card-dark min-h-0 space-y-1 overflow-auto p-3">
          {(people ?? []).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={selected === p.id}
                onClick={() => setSelected(p.id)}
                className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm font-semibold ${
                  selected === p.id
                    ? "bg-(--santa-gold) text-(--santa-night)"
                    : "hover:bg-[#fff]/10"
                }`}
              >
                <Avatar id={p.avatarId} size={30} />
                <span className="truncate">{p.displayName || "Mystery elf"}</span>
              </button>
            </li>
          ))}
        </ul>
        <section className="min-h-0 overflow-auto pr-2">
          {current ? (
            <>
              <div className="mb-5 flex items-center gap-4">
                <Avatar id={current.recipient.avatarId} size={64} />
                <h2 className="santa-display text-3xl font-semibold">
                  Gifts for {current.recipient.displayName}
                </h2>
              </div>
              <ReceivedGiftsView data={current} />
            </>
          ) : (
            <p role="status" className="text-(--santa-ice)">
              Opening the archive…
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

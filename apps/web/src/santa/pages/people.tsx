"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { PublicProfile } from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { AuthedPhoto } from "../components/authed-photo";
import { GiftPile } from "../components/gift-pile";
import { useGiftAction } from "../lib/use-gift-action";
import { useGiftPiles } from "../lib/use-gift-piles";
import { ApiError, api } from "../lib/api";
import { useSession } from "../lib/session";

export function PeoplePage() {
  return (
    <AppShell>
      <Directory />
    </AppShell>
  );
}

function Directory() {
  const { me } = useSession();
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const piles = useGiftPiles();
  const giftAction = useGiftAction();

  useEffect(() => {
    api<PublicProfile[]>("/api/participants")
      .then(setPeople)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Couldn't load colleagues."),
      );
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (people ?? []).filter((p) => !q || p.displayName.toLowerCase().includes(q));
  }, [people, query]);

  return (
    <div className="pt-4">
      <div className="mb-6 flex items-end justify-between gap-6">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">
            Meet the elves
          </h1>
          <p className="mt-1 text-(--santa-ice)/85">
            Everyone in this year&apos;s Secret Santa. Get to know them a little better.
          </p>
        </div>
        <div className="w-72">
          <label htmlFor="people-search" className="sr-only">
            Search colleagues
          </label>
          <input
            id="people-search"
            type="search"
            placeholder="Search by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="santa-field"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="santa-card p-6 font-semibold">
          {error}
        </p>
      )}
      {!people && !error && (
        <p role="status" className="text-(--santa-ice)">
          Gathering the elves…
        </p>
      )}
      {people && shown.length === 0 && (
        <p className="text-(--santa-ice)">No one by that name. Check the spelling?</p>
      )}

      <ul className="grid grid-cols-4 gap-5">
        {shown.map((person, i) => (
          <li
            key={person.id}
            className="santa-rise santa-card group flex flex-col overflow-hidden transition-transform hover:-translate-y-1"
            style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
          >
            <Link href={`/santa/people/view?id=${person.id}`} className="flex flex-1 flex-col">
              <div className="relative h-36 bg-(--santa-ice)">
                {person.photoIds[0] ? (
                  <AuthedPhoto photoId={person.photoIds[0]} alt="" className="size-full" />
                ) : (
                  <div className="grid size-full place-items-center text-sm text-(--santa-muted)">
                    No photos yet
                  </div>
                )}
                {(piles[person.id] ?? 0) > 0 && (
                  <div className="absolute right-2 -bottom-3">
                    <GiftPile
                      boxes={piles[person.id] ?? 0}
                      size={78}
                      interactive={false}
                      label={`${person.displayName}'s gifts`}
                    />
                  </div>
                )}
                <div className="absolute -bottom-7 left-4 rounded-full bg-(--santa-cream) p-1">
                  <Avatar id={person.avatarId} size={56} />
                </div>
              </div>
              <div className="flex flex-1 flex-col px-4 pt-9 pb-3">
                <p className="santa-display text-lg font-semibold text-(--santa-berry) group-hover:text-(--santa-red)">
                  {person.displayName || "Mystery elf"}
                  {person.id === me?.id && (
                    <span className="santa-muted ml-1 text-sm font-normal">(you)</span>
                  )}
                </p>
                <p className="santa-muted mt-1 line-clamp-2 text-sm">
                  {person.description || "Hasn't written anything yet. Very mysterious."}
                </p>
              </div>
            </Link>
            {(() => {
              const action = giftAction(person.id);
              return action ? (
                <Link
                  href={action.href}
                  className={`santa-btn santa-btn-small mx-4 mb-4 ${action.main ? "santa-btn-gold" : "santa-btn-primary"}`}
                >
                  {action.label}
                </Link>
              ) : null;
            })()}
          </li>
        ))}
      </ul>
    </div>
  );
}

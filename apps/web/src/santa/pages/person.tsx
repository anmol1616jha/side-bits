"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PROFILE_PROMPTS, type PublicProfile } from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { AuthedPhoto } from "../components/authed-photo";
import { GiftPile } from "../components/gift-pile";
import { PhotoComments } from "../components/photo-comments";
import { PhotoViewer } from "../components/photo-viewer";
import { useGiftAction } from "../lib/use-gift-action";
import { useGiftPiles } from "../lib/use-gift-piles";
import { usePhotoComments } from "../lib/use-photo-comments";
import { ApiError, api } from "../lib/api";
import { useSession } from "../lib/session";

const VALID_ID = /^[a-f0-9]{24}$/i;

export function PersonPage() {
  const id = useSearchParams().get("id") ?? "";
  return (
    <AppShell>
      {/* Keyed so moving between profiles starts fresh. */}
      <Person key={id} id={id} />
    </AppShell>
  );
}

function Person({ id }: { id: string }) {
  const { me } = useSession();
  const [person, setPerson] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<string | null>(
    VALID_ID.test(id) ? null : "We couldn't find that colleague.",
  );
  const [active, setActive] = useState(0);
  const [viewing, setViewing] = useState(false);
  const piles = useGiftPiles();
  const giftAction = useGiftAction();
  const comments = usePhotoComments(id);

  useEffect(() => {
    if (!VALID_ID.test(id)) return;
    api<PublicProfile>(`/api/participants/${id}`)
      .then(setPerson)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Couldn't load this profile."),
      );
  }, [id]);

  const back = (
    <Link href="/santa/people" className="text-sm font-semibold text-(--santa-ice) hover:underline">
      ← All colleagues
    </Link>
  );

  if (error) {
    return (
      <div className="pt-4">
        {back}
        <p role="alert" className="santa-card mt-4 p-6 font-semibold">
          {error}
        </p>
      </div>
    );
  }
  if (!person)
    return (
      <p role="status" className="pt-6 text-(--santa-ice)">
        Opening their profile…
      </p>
    );

  const answers = PROFILE_PROMPTS.filter((p) => person.prompts[p.key].trim());
  const mainPhoto = person.photoIds[active];
  const commentCount = (photoId: string) => comments.data?.byPhoto[photoId]?.length ?? 0;

  return (
    <div className="pt-4">
      {back}
      {viewing && (
        <PhotoViewer
          photoIds={person.photoIds}
          start={active}
          name={person.displayName}
          onClose={() => setViewing(false)}
          sidebar={(photoId) => <PhotoComments photoId={photoId} state={comments} />}
        />
      )}
      <div className="mt-4 grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6">
        <section className="santa-card santa-rise overflow-hidden p-4">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-(--santa-ice)">
            {mainPhoto ? (
              <button
                type="button"
                onClick={() => setViewing(true)}
                className="group/photo block size-full cursor-zoom-in"
                aria-label={`Open photo ${active + 1} of ${person.displayName} full screen`}
              >
                <AuthedPhoto
                  key={mainPhoto}
                  photoId={mainPhoto}
                  alt={`Photo ${active + 1} of ${person.displayName}`}
                  className="size-full transition-transform duration-300 group-hover/photo:scale-[1.03]"
                />
                <span className="absolute right-3 bottom-3 rounded-full bg-[#000]/55 px-3 py-1 text-xs font-bold text-[#fff] opacity-0 transition-opacity group-hover/photo:opacity-100">
                  ⤢ View full screen
                </span>
              </button>
            ) : null}
            {/* Beside the photo button, not inside it: buttons can't nest. */}
            {mainPhoto && comments.data && (
              <button
                type="button"
                onClick={() => setViewing(true)}
                className="absolute bottom-3 left-3 rounded-full bg-[#000]/60 px-3 py-1 text-xs font-bold text-[#fff] hover:bg-[#000]/75"
              >
                💬{" "}
                {commentCount(mainPhoto) === 0
                  ? comments.data.canComment
                    ? "Add a comment"
                    : "No comments yet"
                  : `${commentCount(mainPhoto)} comment${commentCount(mainPhoto) === 1 ? "" : "s"}`}
              </button>
            )}
            {!mainPhoto && (
              <div className="grid size-full place-items-center text-(--santa-muted)">
                No photos yet
              </div>
            )}
          </div>
          {person.photoIds.length > 1 && (
            <div className="mt-3 flex gap-3">
              {person.photoIds.map((photoId, i) => (
                <button
                  key={photoId}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-pressed={i === active}
                  className={`relative size-20 overflow-hidden rounded-lg ${i === active ? "ring-3 ring-(--santa-red)" : "opacity-75 hover:opacity-100"}`}
                >
                  <AuthedPhoto photoId={photoId} alt="" className="size-full" />
                  {commentCount(photoId) > 0 && (
                    <span
                      className="absolute right-1 bottom-1 rounded-full bg-[#000]/65 px-1.5 text-[11px] font-bold text-[#fff]"
                      aria-label={`${commentCount(photoId)} comments`}
                    >
                      💬 {commentCount(photoId)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="santa-card santa-rise p-7" style={{ animationDelay: "80ms" }}>
          <div className="flex items-center gap-5">
            <Avatar id={person.avatarId} size={96} />
            <div>
              <h1 className="santa-display text-4xl font-semibold text-(--santa-berry)">
                {person.displayName || "Mystery elf"}
              </h1>
              {person.id === me?.id && (
                <Link
                  href="/santa/profile"
                  className="text-sm font-semibold text-(--santa-red) underline"
                >
                  This is you. Edit your profile
                </Link>
              )}
              {(() => {
                const action = giftAction(person.id);
                return action ? (
                  <Link
                    href={action.href}
                    className={`santa-btn santa-btn-small mt-2 ${action.main ? "santa-btn-gold" : "santa-btn-primary"}`}
                  >
                    {action.label}
                  </Link>
                ) : null;
              })()}
            </div>
            {(piles[person.id] ?? 0) > 0 && (
              <div className="ml-auto">
                <GiftPile
                  boxes={piles[person.id] ?? 0}
                  size={120}
                  label={`${person.displayName}'s gifts`}
                />
              </div>
            )}
          </div>
          <p className="mt-5 text-lg whitespace-pre-line">
            {person.description || "Hasn't written anything yet. Very mysterious."}
          </p>
          {answers.length > 0 && (
            <dl className="mt-6 grid grid-cols-2 gap-3">
              {answers.map((prompt) => (
                <div
                  key={prompt.key}
                  className={`rounded-xl bg-(--santa-ice) p-3 ${prompt.key === "interests" || prompt.key === "unknownFact" ? "col-span-2" : ""}`}
                >
                  <dt className="text-xs font-bold uppercase tracking-wide text-(--santa-red)">
                    {prompt.label}
                  </dt>
                  <dd className="mt-0.5">{person.prompts[prompt.key]}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}

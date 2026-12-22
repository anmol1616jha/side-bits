"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  LIMITS,
  MAX_PHOTOS,
  MIN_PHOTOS,
  PROFILE_PROMPTS,
  isAtLeast,
  type Me,
  type ProfileUpdate,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { AVATAR_IDS, Avatar, avatarLabel } from "../components/avatar";
import { AuthedPhoto } from "../components/authed-photo";
import { PhotoViewer } from "../components/photo-viewer";
import { ApiError, api, send } from "../lib/api";
import { prepareImage } from "../lib/photos";
import { useSession } from "../lib/session";

export function ProfileEditPage() {
  return (
    <AppShell>
      <ProfileEditor />
    </AppShell>
  );
}

function toForm(me: Me): ProfileUpdate {
  return {
    displayName: me.displayName,
    description: me.description,
    avatarId: me.avatarId,
    prompts: { ...me.prompts },
  };
}

function ProfileEditor() {
  const { me, event, setMe } = useSession();
  const [form, setForm] = useState<ProfileUpdate | null>(() => (me ? toForm(me) : null));
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  if (!me || !form) return null;
  const locked = event ? isAtLeast(event.state, "LIVE_REVEAL") : false;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setStatus(null);
    try {
      const updated = await api<Me>("/api/me/profile", send("PUT", form));
      setMe(updated);
      setForm(toForm(updated));
      setStatus({
        kind: "ok",
        text: updated.profileComplete ? "Saved! Your profile is all wrapped up. 🎁" : "Saved!",
      });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof ApiError ? err.message : "Couldn't save. Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="pt-2">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">
            Your festive profile
          </h1>
          <p className="mt-1 text-(--santa-ice)/85">
            Colleagues see your name, avatar, photos and answers. Your email stays private.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {status && (
            <p
              role="status"
              className={`text-sm font-semibold ${status.kind === "ok" ? "text-(--santa-gold)" : "text-[#ffb4b4]"}`}
            >
              {status.text}
            </p>
          )}
          <button type="submit" className="santa-btn santa-btn-primary" disabled={locked || saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </div>
      {locked && (
        <p className="mb-4 rounded-xl bg-(--santa-gold) px-4 py-3 font-semibold text-(--santa-night)">
          Profiles are locked now that the reveal has started.
        </p>
      )}

      <fieldset disabled={locked} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-6">
        <div className="space-y-4">
          <section className="santa-card px-6 py-4">
            <div className="flex items-center justify-between">
              <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">
                Pick your avatar
              </h2>
              <Avatar
                id={form.avatarId}
                size={56}
                label={form.avatarId === null ? "No avatar yet" : avatarLabel(form.avatarId)}
              />
            </div>
            <div role="radiogroup" aria-label="Avatar" className="mt-2 grid grid-cols-10 gap-1">
              {AVATAR_IDS.map((id) => {
                const selected = form.avatarId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={avatarLabel(id)}
                    title={avatarLabel(id)}
                    onClick={() => setForm({ ...form, avatarId: id })}
                    className={`rounded-full p-0.5 transition-transform hover:scale-110 ${
                      selected ? "bg-(--santa-red) ring-2 ring-(--santa-gold)" : ""
                    }`}
                  >
                    <Avatar id={id} size={34} />
                  </button>
                );
              })}
            </div>
          </section>
          <PhotoManager
            me={me}
            onChange={(updated) => {
              // Photos save the moment they're added or removed.
              setMe(updated);
              setStatus({
                kind: "ok",
                text: updated.profileComplete
                  ? "Photos saved! Your profile is all wrapped up. 🎁"
                  : "Photos saved!",
              });
            }}
            disabled={locked}
          />
        </div>

        <section className="santa-card space-y-3 px-6 py-5">
          <div>
            <label htmlFor="displayName" className="santa-label">
              Display name
            </label>
            <input
              id="displayName"
              className="santa-field"
              maxLength={LIMITS.displayName}
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </div>
          <div>
            <div className="flex justify-between">
              <label htmlFor="description" className="santa-label">
                A little about you
              </label>
              <span className="santa-muted text-xs">
                {form.description.length}/{LIMITS.description}
              </span>
            </div>
            <textarea
              id="description"
              className="santa-field resize-none"
              rows={2}
              maxLength={LIMITS.description}
              placeholder="What would you want your Secret Santa to know?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <p className="santa-display pt-1 text-lg font-semibold text-(--santa-berry)">
            Fun extras (optional)
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {PROFILE_PROMPTS.map((prompt) => (
              <div
                key={prompt.key}
                className={
                  prompt.key === "interests" || prompt.key === "unknownFact" ? "col-span-2" : ""
                }
              >
                <label htmlFor={prompt.key} className="santa-label">
                  {prompt.label}
                </label>
                <input
                  id={prompt.key}
                  className="santa-field"
                  maxLength={LIMITS.prompt}
                  placeholder={prompt.placeholder}
                  value={form.prompts[prompt.key]}
                  onChange={(e) =>
                    setForm({ ...form, prompts: { ...form.prompts, [prompt.key]: e.target.value } })
                  }
                />
              </div>
            ))}
          </div>
        </section>
      </fieldset>
    </form>
  );
}

function PhotoManager({
  me,
  onChange,
  disabled,
}: {
  me: Me;
  onChange: (me: Me) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      let latest = me;
      for (const file of Array.from(files).slice(0, MAX_PHOTOS - me.photoIds.length)) {
        const dataUrl = await prepareImage(file);
        latest = await api<Me>("/api/me/photos", send("POST", { dataUrl }));
        onChange(latest);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(photoId: string) {
    setError(null);
    setBusy(true);
    try {
      onChange(await api<Me>(`/api/me/photos/${photoId}`, send("DELETE")));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove that photo.");
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  const slots = Array.from({ length: MAX_PHOTOS }, (_, i) => me.photoIds[i] ?? null);
  return (
    <section className="santa-card px-6 py-4">
      <div className="flex items-baseline justify-between">
        <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Photos</h2>
        <span className="santa-muted text-sm">
          {me.photoIds.length}/{MAX_PHOTOS} · at least {MIN_PHOTOS}
        </span>
      </div>
      <p className="santa-muted mt-1 text-sm">
        You, your pets, your happy place. JPEG, PNG or WebP; we shrink them for you.
      </p>
      <div className="mt-2 grid grid-cols-4 gap-3">
        {viewing !== null && (
          <PhotoViewer
            photoIds={me.photoIds}
            start={viewing}
            name="Your photos"
            onClose={() => setViewing(null)}
          />
        )}
        {slots.map((photoId, i) =>
          photoId ? (
            <div key={photoId} className="group relative aspect-[4/3] overflow-hidden rounded-xl">
              <button
                type="button"
                onClick={() => setViewing(i)}
                className="block size-full cursor-zoom-in"
                aria-label={`Open your photo ${i + 1} full screen`}
              >
                <AuthedPhoto photoId={photoId} alt={`Your photo ${i + 1}`} className="size-full" />
              </button>
              {!disabled &&
                (confirming === photoId ? (
                  <div className="absolute inset-0 grid place-items-center gap-1 bg-[#000]/60 p-2 text-center">
                    <button
                      type="button"
                      className="santa-btn santa-btn-primary santa-btn-small"
                      onClick={() => void remove(photoId)}
                      disabled={busy}
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      className="text-xs text-[#fff] underline"
                      onClick={() => setConfirming(null)}
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(photoId)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-[#000]/60 px-2 py-0.5 text-xs font-semibold text-[#fff] opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                    aria-label={`Remove photo ${i + 1}`}
                  >
                    ✕
                  </button>
                ))}
            </div>
          ) : (
            <button
              key={`empty-${i}`}
              type="button"
              disabled={busy || disabled}
              onClick={() => input.current?.click()}
              className="grid aspect-[4/3] place-items-center rounded-xl border-2 border-dashed border-(--santa-berry)/30 text-sm font-semibold text-(--santa-berry) hover:border-(--santa-red) hover:text-(--santa-red)"
            >
              {busy ? "…" : "+ Add"}
            </button>
          ),
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="Add photos"
        onChange={(e) => void upload(e.target.files)}
      />
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-(--santa-cranberry)">
          {error}
        </p>
      )}
    </section>
  );
}

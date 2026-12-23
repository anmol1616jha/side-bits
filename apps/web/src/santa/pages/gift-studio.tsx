"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  MAX_PHOTO_GIFTS,
  PROFILE_PROMPTS,
  formatEventTime,
  giftLinkType,
  normalizeGiftUrl,
  type GiftStudioState,
  type PublicProfile,
  type SentGift,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { EnvelopeReveal } from "../components/envelope-reveal";
import { Bow, GiftCard, WrapAnimation } from "../components/gift-card";
import { AuthedPhoto } from "../components/authed-photo";
import { ApiError, api, giftPhotoPath, send } from "../lib/api";
import { prepareImage } from "../lib/photos";
import { useSession } from "../lib/session";

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

export function GiftStudioPage() {
  return (
    <AppShell>
      <GiftStudio />
    </AppShell>
  );
}

type Tab = "main" | "extra";

function GiftStudio() {
  const { me, event } = useSession();
  const to = useSearchParams().get("to");
  const [studio, setStudio] = useState<GiftStudioState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const [wrapRun, setWrapRun] = useState(0);

  const reload = useCallback(
    () =>
      api<GiftStudioState>("/api/gifts/studio").then(setStudio, (err: unknown) =>
        setError(message(err, "Couldn't open Santa's Workshop.")),
      ),
    [],
  );
  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  if (!me || !event) return null;
  if (!me.participates) {
    return (
      <p className="santa-card mt-6 p-6">
        You&apos;re running the Christmas village this year, so there&apos;s no gift to wrap. Check
        gift progress in{" "}
        <Link href="/santa/admin" className="font-semibold underline">
          North Pole Control
        </Link>
        .
      </p>
    );
  }
  if (error)
    return (
      <p role="alert" className="santa-card mt-6 p-6 font-semibold">
        {error}
      </p>
    );
  if (!studio)
    return (
      <p role="status" className="pt-6 text-(--santa-ice)">
        Opening Santa&apos;s Workshop…
      </p>
    );

  const celebrate = () => setWrapRun(Date.now());
  const timeZone = event.settings.timezone;
  // Arriving from a colleague's "Send a gift" button: open the right tab for them.
  const matchId = studio.assignment.openedAt ? studio.assignment.recipient?.id : undefined;
  const tab: Tab = chosenTab ?? (to && to !== matchId ? "extra" : "main");

  return (
    <div className="pt-2">
      <WrapAnimation run={wrapRun} />
      <div className="mb-5 flex items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <Bow size={70} className="-rotate-12 drop-shadow-lg" />
          <div>
            <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">
              Santa&apos;s Workshop
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-snug text-(--santa-ice)/85">
              A gift that made me think of you… a present, a song, a laugh, an inside joke, or a
              little surprise just for you.
            </p>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="Gift type"
          className="flex gap-1 rounded-full bg-[#000]/25 p-1 ring-1 ring-(--santa-gold)/30"
        >
          {(
            [
              ["main", "⭐ Secret Santa gift", studio.mainGift ? "Wrapped" : null],
              [
                "extra",
                "🎁 Extra gifts",
                studio.additionalGifts.length ? `${studio.additionalGifts.length} sent` : null,
              ],
            ] as const
          ).map(([value, label, badge]) => (
            <button
              key={value}
              role="tab"
              type="button"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                tab === value
                  ? "bg-(--santa-gold) text-(--santa-night) shadow"
                  : "text-(--santa-ice) hover:bg-[#fff]/10"
              }`}
            >
              {label}
              {badge && (
                <span
                  className={`rounded-full px-2 py-px text-[10px] uppercase ${tab === value ? "bg-(--santa-night)/15" : "bg-[#fff]/15"}`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel">
        {tab === "main" ? (
          <MainGiftPanel
            studio={studio}
            timeZone={timeZone}
            cutoff={event.settings.mainGiftCutoffAt}
            onSaved={reload}
            onCelebrate={celebrate}
          />
        ) : (
          <ExtraGiftsPanel
            studio={studio}
            meId={me.id}
            meName={me.displayName}
            initialRecipient={to && to !== matchId ? to : ""}
            opensAt={event.settings.additionalGiftsOpenAt}
            timeZone={timeZone}
            onChanged={reload}
            onCelebrate={celebrate}
          />
        )}
      </div>
    </div>
  );
}

function FlagNotice({ note }: { note: string | null }) {
  if (!note) return null;
  return (
    <p
      role="status"
      className="rounded-xl bg-(--santa-gold) px-4 py-3 text-sm font-semibold text-(--santa-night)"
    >
      🔔 A note from HR: {note}
    </p>
  );
}

function MessageField({
  value,
  onChange,
  limit,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  limit: number;
  id: string;
}) {
  const over = value.length > limit;
  return (
    <div>
      <div className="flex justify-between">
        <label htmlFor={id} className="santa-label">
          Your message
        </label>
        <span
          className={`text-xs ${over ? "font-bold text-(--santa-red)" : "santa-muted"}`}
          aria-live="polite"
        >
          {value.length}/{limit}
        </span>
      </div>
      <textarea
        id={id}
        rows={4}
        className="santa-field resize-none"
        placeholder="Why this gift? A memory, a thank-you, an inside joke…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Note starters">
        {STARTERS.map((starter) => (
          <button
            key={starter}
            type="button"
            className="rounded-full bg-(--santa-berry)/8 px-2.5 py-1 text-xs font-semibold text-(--santa-berry) hover:bg-(--santa-berry)/15"
            onClick={() => onChange(value.trim() ? `${value.trimEnd()} ${starter}` : starter)}
          >
            + {starter}
          </button>
        ))}
      </div>
    </div>
  );
}

const STARTERS = [
  "This made me think of you because…",
  "Thank you for…",
  "Remember when…",
  "Merry Christmas! 🎄",
];

const TYPE_HINT: Record<string, string> = {
  video: "🎬 Looks like something to watch!",
  music: "🎵 Ooh, a song!",
  image: "🖼️ A picture, nice.",
  document: "📖 Something to read.",
  game: "🎮 Game on!",
  link: "✨ A little surprise.",
};

function UrlField({
  value,
  onChange,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  id: string;
}) {
  const check = value.trim() ? normalizeGiftUrl(value) : null;
  return (
    <div>
      <label htmlFor={id} className="santa-label">
        Gift link
      </label>
      <input
        id={id}
        // Plain text, not type="url": the browser's own check rejects "youtube.com/…" without https://,
        // which our validation accepts and completes.
        type="text"
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        className="santa-field"
        placeholder="https://…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-hint`}
      />
      <p
        id={`${id}-hint`}
        className={`mt-1 text-xs ${check && !check.ok ? "font-semibold text-(--santa-red)" : "santa-muted"}`}
      >
        {check && !check.ok
          ? check.error
          : check?.ok
            ? `${TYPE_HINT[giftLinkType(check.url)]} Make sure it opens without logging in.`
            : "Any public web link. Make sure your colleague can open it without logging in."}
      </p>
    </div>
  );
}

type GiftMode = "link" | "photo";

/** Link or photo: each wrap holds one or the other. */
function ModeSwitch({ mode, onChange }: { mode: GiftMode; onChange: (mode: GiftMode) => void }) {
  return (
    <div
      role="radiogroup"
      aria-label="What's inside"
      className="flex w-fit gap-1 rounded-full bg-(--santa-berry)/8 p-1"
    >
      {(
        [
          ["link", "🔗 A link"],
          ["photo", "🖼️ A photo"],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          onClick={() => onChange(value)}
          className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
            mode === value
              ? "bg-(--santa-red) text-[#fff] shadow"
              : "text-(--santa-berry) hover:bg-(--santa-berry)/10"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** One picture per wrap, shrunk in the browser like profile photos (≤ 1.5 MB). */
function PhotoField({
  id,
  src,
  onChange,
  used,
}: {
  id: string;
  /** What's shown: a newly chosen picture (data: URL) or the saved one. */
  src: string | null;
  onChange: (dataUrl: string) => void;
  /** Photo gifts already sent, counting this one if it's saved as a photo. */
  used: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await prepareImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't use that photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className="santa-label">
        Gift photo
      </label>
      <div className="flex items-center gap-3">
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#fff] text-2xl shadow-sm">
          {src ? (
            <AuthedPhoto photoId={src} alt="Your gift photo" className="size-full" />
          ) : (
            <span aria-hidden="true">🖼️</span>
          )}
        </div>
        <div className="min-w-0">
          <label
            className={`santa-btn santa-btn-quiet santa-btn-small cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}
          >
            {busy ? "Shrinking…" : src ? "Change photo" : "Choose a photo"}
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <p
            className={`mt-1 text-xs ${error ? "font-semibold text-(--santa-red)" : "santa-muted"}`}
          >
            {error ??
              `One picture per gift, shrunk to under 1.5 MB. ${used}/${MAX_PHOTO_GIFTS} photo gifts used.`}
          </p>
        </div>
      </div>
    </div>
  );
}

const photoGiftsUsed = (studio: GiftStudioState) =>
  [studio.mainGift, ...studio.additionalGifts].filter((g) => g?.photo).length;

function MainGiftPanel({
  studio,
  timeZone,
  cutoff,
  onSaved,
  onCelebrate,
}: {
  studio: GiftStudioState;
  timeZone: string;
  cutoff: string;
  onSaved: () => Promise<void>;
  onCelebrate: () => void;
}) {
  const saved = studio.mainGift;
  const [mode, setMode] = useState<GiftMode>(saved?.photo ? "photo" : "link");
  const [url, setUrl] = useState(saved?.url ?? "");
  /** A newly chosen picture, not uploaded yet. */
  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState(saved?.message ?? "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [revealing, setRevealing] = useState(false);

  const view = studio.assignment;
  if (view.status !== "ready" || !view.recipient) {
    return (
      <div className="santa-card p-8 text-center">
        <p className="santa-display text-2xl font-semibold text-(--santa-berry)">
          Your match is still sealed
        </p>
        <p className="santa-muted mt-2">
          {view.status === "pending"
            ? "The elves haven't drawn names yet."
            : `Envelopes open ${formatEventTime(view.revealAt, timeZone)}.`}
        </p>
      </div>
    );
  }
  if (!view.openedAt) {
    return (
      <div className="santa-card p-8 text-center">
        <p className="santa-display text-2xl font-semibold text-(--santa-berry)">
          First, open your envelope!
        </p>
        <button
          type="button"
          className="santa-btn santa-btn-primary mt-4"
          onClick={() => setRevealing(true)}
        >
          Open your envelope
        </button>
        {revealing && (
          <EnvelopeReveal onOpened={() => void onSaved()} onClose={() => setRevealing(false)} />
        )}
      </div>
    );
  }

  const recipient = view.recipient;
  // The saved picture, re-fetched whenever the gift is re-saved.
  const savedPhoto =
    saved?.photo && saved.id
      ? `${giftPhotoPath(saved.id)}?v=${encodeURIComponent(saved.updatedAt)}`
      : null;
  const shownPhoto = photo ?? savedPhoto;
  const textChanged = text !== (saved?.message ?? "");
  const dirty =
    mode === "link"
      ? url !== (saved?.url ?? "") || textChanged || Boolean(saved?.photo)
      : photo !== null || !saved?.photo || textChanged;
  const valid =
    (mode === "link" ? normalizeGiftUrl(url).ok : Boolean(shownPhoto)) &&
    text.trim().length > 0 &&
    text.length <= studio.messageLimit;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const content = mode === "link" ? { url } : photo ? { photo } : { keepPhoto: true as const };
      const gift = await api<SentGift>(
        "/api/gifts/main",
        send("PUT", { ...content, message: text }),
      );
      setUrl(gift.url);
      setPhoto(null);
      setText(gift.message);
      onCelebrate();
      setStatus({
        ok: true,
        text: saved ? "Re-wrapped! Your gift is updated." : "Wrapped and under the tree! 🎁",
      });
      await onSaved();
    } catch (err) {
      setStatus({ ok: false, text: message(err, "Couldn't save your gift.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)] items-start gap-6">
      <RecipientTag person={recipient} title="You're the Secret Santa for" />
      <form onSubmit={save} noValidate className="santa-card space-y-4 p-6">
        <h2 className="santa-display text-2xl font-semibold text-(--santa-berry)">
          {saved ? "Your wrapped gift" : "Wrap your gift"}
        </h2>
        <FlagNotice note={saved?.flagNote ?? null} />
        {studio.canEditMain ? (
          <>
            <ModeSwitch mode={mode} onChange={setMode} />
            {mode === "link" ? (
              <UrlField id="main-url" value={url} onChange={setUrl} />
            ) : (
              <PhotoField
                id="main-photo"
                src={shownPhoto}
                onChange={setPhoto}
                used={photoGiftsUsed(studio)}
              />
            )}
            <MessageField
              id="main-message"
              value={text}
              onChange={setText}
              limit={studio.messageLimit}
            />
            <div className="flex items-center justify-between gap-3">
              <p className="santa-muted text-xs">
                {saved
                  ? `Saved ${formatEventTime(saved.updatedAt, timeZone)}.`
                  : "Not wrapped yet."}{" "}
                Editable until {formatEventTime(cutoff, timeZone)}.
              </p>
              <button
                type="submit"
                className="santa-btn santa-btn-primary shrink-0"
                disabled={busy || !dirty || !valid}
              >
                {busy ? "Wrapping…" : saved ? "🎀 Re-wrap gift" : "🎀 Wrap it up"}
              </button>
            </div>
          </>
        ) : (
          <p className="santa-muted">
            {saved
              ? "Your gift is locked in for the reveal. 🔒"
              : "The main gift can't be added right now."}
          </p>
        )}
        {status && (
          <p
            role={status.ok ? "status" : "alert"}
            className={`text-sm font-semibold ${status.ok ? "text-(--santa-berry)" : "text-(--santa-red)"}`}
          >
            {status.text}
          </p>
        )}
      </form>
      <div className="pt-4">
        <p className="mb-5 text-sm font-semibold text-(--santa-ice)">
          ✨ Live preview: what {recipient.displayName || "they"} will see on Thursday
        </p>
        <GiftCard
          url={mode === "link" ? url : ""}
          photoSrc={mode === "photo" ? shownPhoto : null}
          placeholder={
            mode === "link" ? "Paste a link to see it here" : "Choose a photo to see it here"
          }
          message={text}
          kind="main"
          toName={recipient.displayName}
        />
        <p className="mt-3 text-xs text-(--santa-ice)/70">
          Signed &ldquo;Your Secret Santa&rdquo; until the live reveal unmasks you. 🤫
        </p>
      </div>
    </div>
  );
}

/** Who the gift is for, with ideas pulled from their profile answers. */
function RecipientTag({ person, title }: { person: PublicProfile; title: string }) {
  const ideas = PROFILE_PROMPTS.filter(
    (p) => p.key !== "unknownFact" && person.prompts[p.key]?.trim(),
  );
  return (
    <aside className="santa-card santa-card-trim flex flex-col items-center p-5 text-center">
      <p className="text-[11px] font-extrabold tracking-[0.18em] text-(--santa-red) uppercase">
        {title}
      </p>
      <div className="mt-3 rounded-full bg-(--santa-ice) p-1.5 ring-2 ring-(--santa-gold)">
        <Avatar id={person.avatarId} size={88} />
      </div>
      <p className="santa-display mt-2 text-2xl leading-tight font-semibold text-(--santa-berry)">
        {person.displayName || "Mystery elf"}
      </p>
      {ideas.length > 0 ? (
        <div className="mt-4 w-full text-left">
          <p className="text-xs font-bold text-(--santa-berry)">💡 Gift ideas from their profile</p>
          <dl className="mt-2 space-y-1.5">
            {ideas.map((p) => (
              <div key={p.key} className="rounded-xl bg-[#fff] px-3 py-1.5 shadow-sm">
                <dt className="text-[10px] font-bold tracking-wide text-(--santa-red) uppercase">
                  {p.label}
                </dt>
                <dd className="line-clamp-2 text-sm">{person.prompts[p.key]}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="santa-muted mt-3 text-sm">
          No profile answers yet. Peek again later for gift ideas!
        </p>
      )}
      <Link
        href={`/santa/people/view?id=${person.id}`}
        className="mt-3 text-sm font-semibold text-(--santa-berry) underline"
      >
        See their full profile
      </Link>
    </aside>
  );
}

function ExtraGiftsPanel({
  studio,
  meId,
  meName,
  initialRecipient,
  opensAt,
  timeZone,
  onChanged,
  onCelebrate,
}: {
  studio: GiftStudioState;
  meId: string;
  meName: string;
  initialRecipient: string;
  opensAt: string;
  timeZone: string;
  onChanged: () => Promise<void>;
  onCelebrate: () => void;
}) {
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [recipientId, setRecipientId] = useState(initialRecipient);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<GiftMode>("link");
  const [url, setUrl] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [takingBack, setTakingBack] = useState<string | null>(null);

  useEffect(() => {
    api<PublicProfile[]>("/api/participants")
      .then(setPeople)
      .catch(() => setPeople([]));
  }, []);

  const match = studio.assignment.openedAt ? studio.assignment.recipient : null;
  const options = useMemo(() => {
    const others = (people ?? []).filter((p) => p.id !== meId);
    // The assigned match goes first, as the priority.
    return match
      ? [...others.filter((p) => p.id === match.id), ...others.filter((p) => p.id !== match.id)]
      : others;
  }, [people, meId, match]);
  const chosen = options.find((p) => p.id === recipientId);
  const found = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? options.filter((p) => p.displayName.toLowerCase().includes(q)) : options;
  }, [options, search]);
  const valid =
    Boolean(chosen) &&
    (mode === "link" ? normalizeGiftUrl(url).ok : photo !== null) &&
    text.trim().length > 0 &&
    text.length <= studio.messageLimit;

  async function sendGift(e: FormEvent) {
    e.preventDefault();
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await api<SentGift>(
        "/api/gifts/additional",
        send("POST", {
          recipientId,
          ...(mode === "link" ? { url } : { photo }),
          message: text,
        }),
      );
      onCelebrate();
      setStatus({
        ok: true,
        text: chosen ? `Sent! A new box just landed under ${chosen.displayName}'s tree.` : "Sent!",
      });
      setUrl("");
      setPhoto(null);
      setText("");
      setRecipientId("");
      setConfirming(false);
      await onChanged();
    } catch (err) {
      setStatus({ ok: false, text: message(err, "Couldn't send that gift.") });
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  async function takeBack(id: string) {
    try {
      await api(`/api/gifts/additional/${id}`, send("DELETE"));
      await onChanged();
    } catch (err) {
      setStatus({ ok: false, text: message(err, "Couldn't take that gift back.") });
    } finally {
      setTakingBack(null);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-6">
      <div className="space-y-4">
        {match && !studio.mainGift && (
          <p className="rounded-xl bg-(--santa-gold) px-4 py-3 text-sm font-semibold text-(--santa-night)">
            Psst! Your Secret Santa gift for {match.displayName} is still waiting to be wrapped.
            That one comes first!
          </p>
        )}
        {studio.canSendAdditional ? (
          <form onSubmit={sendGift} noValidate className="santa-card space-y-4 p-6">
            <div>
              <label className="santa-label" htmlFor="extra-recipient-search">
                Who is it for?
              </label>
              {chosen ? (
                <div className="flex items-center gap-3 rounded-xl bg-[#fff] p-2 pr-3 ring-2 ring-(--santa-red)">
                  <Avatar id={chosen.avatarId} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="santa-display truncate text-lg font-semibold text-(--santa-berry)">
                      {chosen.displayName || "Mystery elf"}
                    </p>
                    {match?.id === chosen.id && (
                      <p className="text-xs font-semibold text-(--santa-red)">
                        ⭐ Your Secret Santa match
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="santa-btn santa-btn-quiet santa-btn-small"
                    onClick={() => {
                      setRecipientId("");
                      setConfirming(false);
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <input
                    id="extra-recipient-search"
                    type="search"
                    className="santa-field"
                    placeholder={`Search ${options.length} colleagues by name…`}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    autoComplete="off"
                  />
                  <ul
                    aria-label="Colleagues"
                    className="mt-2 grid max-h-40 grid-cols-2 gap-1 overflow-auto rounded-xl bg-[#fff]/60 p-1"
                  >
                    {found.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setRecipientId(p.id);
                            setSearch("");
                            setConfirming(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm font-semibold hover:bg-(--santa-ice)"
                        >
                          <Avatar id={p.avatarId} size={28} />
                          <span className="min-w-0 flex-1 truncate">
                            {p.displayName || "Mystery elf"}
                          </span>
                          {match?.id === p.id && (
                            <span title="Your Secret Santa match" aria-label="Your match">
                              ⭐
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                    {people === null && <li className="santa-muted p-2 text-sm">Loading…</li>}
                    {people !== null && found.length === 0 && (
                      <li className="santa-muted col-span-2 p-2 text-sm">No one by that name.</li>
                    )}
                  </ul>
                </>
              )}
            </div>
            <ModeSwitch
              mode={mode}
              onChange={(m) => {
                setMode(m);
                setConfirming(false);
              }}
            />
            {mode === "link" ? (
              <UrlField
                id="extra-url"
                value={url}
                onChange={(v) => {
                  setUrl(v);
                  setConfirming(false);
                }}
              />
            ) : (
              <PhotoField
                id="extra-photo"
                src={photo}
                onChange={(v) => {
                  setPhoto(v);
                  setConfirming(false);
                }}
                used={photoGiftsUsed(studio)}
              />
            )}
            <MessageField
              id="extra-message"
              value={text}
              onChange={(v) => {
                setText(v);
                setConfirming(false);
              }}
              limit={studio.messageLimit}
            />
            {confirming && chosen ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-(--santa-ice) p-3">
                <p className="text-sm font-semibold">
                  Send this to {chosen.displayName}, signed from you? You can take it back until the
                  reveal.
                </p>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    className="santa-btn santa-btn-quiet santa-btn-small"
                    onClick={() => setConfirming(false)}
                  >
                    Edit
                  </button>
                  <button
                    type="submit"
                    className="santa-btn santa-btn-primary santa-btn-small"
                    disabled={busy}
                  >
                    {busy ? "Sending…" : "🎀 Yes, send it"}
                  </button>
                </div>
              </div>
            ) : (
              <button type="submit" className="santa-btn santa-btn-primary" disabled={!valid}>
                Review gift
              </button>
            )}
            {status && (
              <p
                role={status.ok ? "status" : "alert"}
                className={`text-sm font-semibold ${status.ok ? "text-(--santa-berry)" : "text-(--santa-red)"}`}
              >
                {status.text}
              </p>
            )}
          </form>
        ) : (
          <div className="santa-card p-6">
            <p className="santa-display text-xl font-semibold text-(--santa-berry)">
              Extra gifts aren&apos;t open right now
            </p>
            <p className="santa-muted mt-1 text-sm">
              {new Date(opensAt) > new Date()
                ? `They open ${formatEventTime(opensAt, timeZone)}. Then you can surprise anyone who made your year.`
                : "The window for extra gifts has closed."}
            </p>
          </div>
        )}
      </div>
      <div className="space-y-4 pt-4">
        <p className="text-sm font-semibold text-(--santa-ice)">
          ✨ Live preview, signed with your name
        </p>
        <GiftCard
          url={mode === "link" ? url : ""}
          photoSrc={mode === "photo" ? photo : null}
          placeholder={
            mode === "link" ? "Paste a link to see it here" : "Choose a photo to see it here"
          }
          message={text}
          kind="additional"
          from={meName || "You"}
          toName={chosen?.displayName}
        />
        <SentList
          gifts={studio.additionalGifts}
          canTakeBack={studio.canSendAdditional}
          takingBack={takingBack}
          setTakingBack={setTakingBack}
          onTakeBack={takeBack}
        />
      </div>
    </div>
  );
}

function SentList({
  gifts,
  canTakeBack,
  takingBack,
  setTakingBack,
  onTakeBack,
}: {
  gifts: SentGift[];
  canTakeBack: boolean;
  takingBack: string | null;
  setTakingBack: (id: string | null) => void;
  onTakeBack: (id: string) => Promise<void>;
}) {
  if (gifts.length === 0) return null;
  return (
    <section className="santa-card-dark max-h-56 overflow-auto p-4">
      <h2 className="text-sm font-bold text-(--santa-gold)">
        🎁 Gifts you&apos;ve sent ({gifts.length})
      </h2>
      <ul className="mt-2 space-y-2">
        {gifts.map((g) => (
          <li key={g.id} className="rounded-xl bg-[#fff]/5 p-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  To {g.recipientName}
                  {g.photo && <span className="ml-2 text-xs text-(--santa-gold)">🖼️ Photo</span>}
                </p>
                <p className="line-clamp-2 text-(--santa-ice)/80 [overflow-wrap:anywhere]">
                  {g.message}
                </p>
              </div>
              {canTakeBack &&
                (takingBack === g.id ? (
                  <span className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      className="text-xs font-bold text-[#ffb4b4] underline"
                      onClick={() => void onTakeBack(g.id)}
                    >
                      Take it back
                    </button>
                    <button
                      type="button"
                      className="text-xs underline"
                      onClick={() => setTakingBack(null)}
                    >
                      Keep
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="shrink-0 text-xs underline"
                    onClick={() => setTakingBack(g.id)}
                  >
                    Take back
                  </button>
                ))}
            </div>
            {g.flagNote && (
              <p className="mt-1 text-xs font-semibold text-(--santa-gold)">🔔 HR: {g.flagNote}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

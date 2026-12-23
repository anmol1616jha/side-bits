"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PROFILE_PROMPTS,
  type PublicProfile,
  type RevealConsoleState,
  type StageGift,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { AuthedPhoto } from "../components/authed-photo";
import { Avatar } from "../components/avatar";
import { Confetti } from "../components/confetti";
import { Bunting, Gingerbread, Holly, Stocking } from "../components/decor";
import { FullscreenButton } from "../components/fullscreen-button";
import { Bow, GiftCard } from "../components/gift-card";
import { GiftPreview } from "../components/gift-preview";
import { PhotoViewer } from "../components/photo-viewer";
import { giftPhotoPath } from "../lib/api";
import { sleep, useRevealConsole } from "../lib/use-reveal";

export function RevealStagePage() {
  return (
    <AppShell admin stage>
      <Stage />
    </AppShell>
  );
}

const LINEUP = "/santa/reveal";

type Current = NonNullable<RevealConsoleState["current"]>;
type Theatre = "unwrap" | "drum-santa" | "drum-gift" | null;

/** One sender's card: their gifts to this person, in order. */
interface Card {
  group: number;
  gifts: StageGift[];
  santa: boolean;
  opened: boolean;
  signed: boolean;
}

function cardsOf(current: Current): Card[] {
  const cards: Card[] = [];
  for (const gift of current.gifts) {
    const card = (cards[gift.group] ??= {
      group: gift.group,
      gifts: [],
      santa: false,
      opened: true,
      signed: true,
    });
    card.gifts.push(gift);
    card.santa ||= gift.kind === "main";
    card.opened &&= gift.opened;
    card.signed &&= gift.senderRevealed;
  }
  return cards;
}

/**
 * Which card the stage shows, from the stored state alone, so a refresh mid-meeting lands on the
 * same moment: the card waiting to be unmasked, else the last card opened. Null before any opens.
 */
function focusGroup(current: Current): number | null {
  const { next } = current;
  if (next.type === "reveal_sender") return next.group;
  if (next.type === "open_group") return next.group > 0 ? next.group - 1 : null;
  const last = current.gifts[current.gifts.length - 1];
  return last ? last.group : null;
}

function actionLabel(current: Current, cards: Card[]): string {
  const { next } = current;
  if (next.type === "open_group") {
    const card = cards[next.group];
    if (card?.santa) return "🎁 Open the Secret Santa gift";
    return card && card.gifts.length > 1
      ? `🎁 Open the next ${card.gifts.length} gifts`
      : "🎁 Open the next gift";
  }
  if (next.type === "reveal_sender")
    return cards[next.group]?.santa ? "🥁 Unmask the Secret Santa" : "🥁 Reveal who sent this";
  if (next.type === "finish") return "🎉 Finish & celebrate";
  return "🎲 Next lucky draw";
}

// Only ever called from event handlers, never while rendering.
const stamp = () => Date.now();

/** HR's stage for whoever the lineup picked: open each card, reveal who sent it, celebrate. */
function Stage() {
  const router = useRouter();
  const { state, error, busy, call } = useRevealConsole();
  const [theatre, setTheatre] = useState<Theatre>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [picked, setPicked] = useState<{ group: number; index: number } | null>(null);
  const [peek, setPeek] = useState(false);
  const [burst, setBurst] = useState(0);
  const current = state?.current ?? null;

  const step = useCallback(async () => {
    if (busy || theatre || !current) return;
    const next = current.next;
    if (next.type === "none") {
      router.push(`${LINEUP}?draw=1`);
      return;
    }
    setViewing(null);
    // A little theatre while the server does the step: the box shakes, the drum rolls.
    const santa = current.gifts.some(
      (g) => "group" in next && g.group === next.group && g.kind === "main",
    );
    const show: Theatre =
      next.type === "open_group"
        ? "unwrap"
        : next.type === "reveal_sender"
          ? santa
            ? "drum-santa"
            : "drum-gift"
          : null;
    setTheatre(show);
    const [result] = await Promise.all([
      call("/api/admin/reveal/step", { expect: next }),
      sleep(show === "unwrap" ? 1100 : show ? 2200 : 0),
    ]);
    setTheatre(null);
    if (result && (next.type === "reveal_sender" || result.current?.next.type === "none")) {
      setBurst(stamp());
    }
  }, [busy, theatre, current, call, router]);

  async function later() {
    if (await call("/api/admin/reveal/skip")) router.push(LINEUP);
  }

  // → or Space moves the show along, so HR can drive it while talking.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, button, a, iframe, [role=dialog]")) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        void step();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  if (!state) {
    return (
      <p role="status" className="pt-6 text-(--santa-ice)">
        {error ?? "Setting up the stage…"}
      </p>
    );
  }
  if (!current) {
    return (
      <div className="grid h-[calc(100dvh-var(--santa-chrome))] place-items-center">
        <div className="text-center">
          <p className="text-6xl" aria-hidden="true">
            🎭
          </p>
          <h1 className="santa-display mt-3 text-4xl font-semibold text-(--santa-gold)">
            The stage is empty
          </h1>
          <p className="mt-2 text-(--santa-ice)">Pick someone from the lineup to begin.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href={LINEUP} className="santa-btn santa-btn-ghost">
              ← Back to the lineup
            </Link>
            {state.open && (
              <Link href={`${LINEUP}?draw=1`} className="santa-btn santa-btn-gold">
                🎲 Lucky draw
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const cards = cardsOf(current);
  const finished = current.next.type === "none";
  const shown = viewing ?? focusGroup(current);
  const card = shown === null ? null : (cards[shown] ?? null);
  const first = current.recipient.displayName.split(" ")[0] || "Elf";
  const active = picked && picked.group === shown ? picked.index : 0;

  return (
    <div className="santa-stage flex h-[calc(100dvh-var(--santa-chrome))] min-h-[34rem] flex-col">
      <Confetti burst={burst} />
      <div className="flex shrink-0 items-center gap-3">
        <Link href={LINEUP} className="santa-btn santa-btn-ghost santa-btn-small">
          ← Lineup
        </Link>
        {error && (
          <span role="alert" className="text-sm font-semibold text-[#ffb4b4]">
            {error}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            aria-pressed={peek}
            className={`santa-btn santa-btn-small ${peek ? "santa-btn-gold" : "santa-btn-ghost"}`}
            onClick={() => setPeek((p) => !p)}
            title="Who sent what, for HR's eyes only"
          >
            👀 HR peek
          </button>
          {!finished && (
            <button
              type="button"
              className="santa-btn santa-btn-ghost santa-btn-small"
              disabled={busy || theatre !== null}
              onClick={() => void later()}
            >
              ⏭ Reveal later
            </button>
          )}
          <FullscreenButton />
        </div>
      </div>

      <div className="mt-3 grid min-h-0 flex-1 grid-cols-[17rem_minmax(0,1fr)_16rem] gap-4">
        <SpotlightBanner person={current.recipient} />

        <section className="santa-spotlight relative flex min-h-0 min-w-0 flex-col items-center overflow-hidden rounded-3xl px-6 pb-4">
          <Holly size={60} className="pointer-events-none absolute -top-2 -left-2 -rotate-12" />
          <Holly size={60} className="pointer-events-none absolute -top-2 -right-2 rotate-12" />
          <Bunting text={first} className="h-auto max-h-16 max-w-[55%] shrink-0" />

          <div className="flex min-h-0 w-full flex-1 flex-col py-3">
            {theatre === "unwrap" ? (
              <Centered>
                <Unwrapping />
              </Centered>
            ) : theatre ? (
              <Centered>
                <Drumroll santa={theatre === "drum-santa"} />
              </Centered>
            ) : cards.length === 0 ? (
              <Centered>
                <Message
                  title="No gifts this time"
                  text={`Press Finish to mark ${first} revealed, then on to the next lucky draw.`}
                />
              </Centered>
            ) : card === null ? (
              <Centered>
                <Intro cards={cards} first={first} />
              </Centered>
            ) : (
              <CardView
                card={card}
                recipient={current.recipient.displayName}
                active={active}
                onOpen={(index) => setPicked({ group: card.group, index })}
              />
            )}
          </div>

          <button
            type="button"
            className={`santa-btn shrink-0 px-10 text-lg ${finished ? "santa-btn-gold" : "santa-btn-primary"}`}
            disabled={busy || theatre !== null}
            onClick={() => void step()}
          >
            {theatre ? "…" : actionLabel(current, cards)}
          </button>
          <p className="mt-1 shrink-0 text-xs text-(--santa-ice)/60">
            {finished ? `That's all for ${first}! ` : ""}Tip: press → to continue
          </p>
        </section>

        {peek ? (
          <PeekPanel cards={cards} />
        ) : (
          <aside className="flex min-h-0 flex-col gap-3" aria-label="Gifts under the tree">
            <SenderPanel
              card={theatre ? null : card}
              drum={theatre?.startsWith("drum") ?? false}
              empty={cards.length === 0}
            />
            <CardList
              cards={cards}
              shown={shown}
              onView={(group) => setViewing(group)}
              finished={finished}
            />
          </aside>
        )}
      </div>
    </div>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 place-items-center overflow-auto">{children}</div>;
}

/**
 * The person in the spotlight, hung up like a banner: their photos as polaroids (click to look
 * closer), their own words, and the things they love. The room learns a little about them.
 */
function SpotlightBanner({ person }: { person: PublicProfile }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const [cover, ...more] = person.photoIds;
  const answers = PROFILE_PROMPTS.filter((p) => person.prompts[p.key].trim());
  const name = person.displayName || "Mystery elf";
  return (
    <aside
      className="santa-banner relative flex min-h-0 flex-col items-center overflow-auto px-4 pt-5 pb-5 text-center *:shrink-0"
      aria-label={`About ${name}`}
    >
      <p className="text-[11px] font-extrabold tracking-[0.3em] text-(--santa-gold) uppercase">
        ✦ In the spotlight ✦
      </p>
      {cover ? (
        <button
          type="button"
          onClick={() => setViewing(0)}
          className="santa-polaroid mt-4 -rotate-3 cursor-zoom-in transition hover:rotate-0"
          aria-label={`Look closer at ${name}'s photo`}
        >
          <AuthedPhoto photoId={cover} alt={name} className="size-32" />
        </button>
      ) : (
        <div className="mt-4 rounded-full bg-(--santa-cream) p-1.5 ring-4 ring-(--santa-gold)">
          <Avatar id={person.avatarId} size={112} />
        </div>
      )}
      <div className="mt-2 flex max-w-full items-center justify-center gap-2">
        {cover && <Avatar id={person.avatarId} size={30} />}
        <h1 className="santa-display text-2xl leading-tight font-semibold break-words text-(--santa-cream)">
          {name}
        </h1>
      </div>
      {person.description && (
        <p className="santa-display mt-1 text-[15px] leading-snug text-(--santa-ice) italic">
          “{person.description}”
        </p>
      )}
      {more.length > 0 && (
        <div className="santa-photo-line mt-3 flex justify-center gap-3 pt-3">
          {more.slice(0, 3).map((id, i) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewing(i + 1)}
              className={`santa-polaroid santa-polaroid-small cursor-zoom-in transition hover:rotate-0 ${i % 2 ? "rotate-3" : "-rotate-3"}`}
              aria-label={`Photo ${i + 2} of ${name}`}
            >
              <AuthedPhoto photoId={id} alt="" className="size-12" />
            </button>
          ))}
        </div>
      )}
      {answers.length > 0 && (
        <dl className="mt-3 w-full space-y-1.5 text-left">
          {answers.map((prompt) => (
            <div key={prompt.key} className="rounded-xl bg-[#fff]/8 px-3 py-1.5">
              <dt className="text-[10px] font-extrabold tracking-wider text-(--santa-gold) uppercase">
                {prompt.label}
              </dt>
              <dd className="text-sm leading-snug break-words text-(--santa-cream)">
                {person.prompts[prompt.key]}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!person.description && answers.length === 0 && (
        <div className="mt-6 flex flex-col items-center">
          <div className="flex items-end gap-3" aria-hidden="true">
            <Stocking size={54} className="santa-sway" />
            <Gingerbread size={70} className="santa-bob" />
          </div>
          <p className="santa-display mt-3 text-lg text-(--santa-ice) italic">
            A true mystery elf. Ask {name.split(" ")[0]} one fun fact live! 🎤
          </p>
        </div>
      )}
      {viewing !== null && (
        <PhotoViewer
          photoIds={person.photoIds}
          start={viewing}
          name={name}
          onClose={() => setViewing(null)}
        />
      )}
    </aside>
  );
}

/** The open card beside a live preview of the gift picked on it. */
function CardView({
  card,
  recipient,
  active,
  onOpen,
}: {
  card: Card;
  recipient: string;
  active: number;
  onOpen: (index: number) => void;
}) {
  const sender = card.gifts[0]!.sender;
  const gift = card.gifts[active] ?? card.gifts[0]!;
  return (
    <div
      key={card.group}
      className="grid min-h-0 flex-1 grid-cols-[minmax(19rem,25rem)_minmax(0,1fr)] gap-5"
    >
      <div className="santa-flip-in min-h-0 overflow-auto px-1 pt-7 pb-2">
        <GiftCard
          items={card.gifts}
          kind={card.santa ? "main" : "additional"}
          from={card.signed ? sender.displayName : "???"}
          toName={recipient}
          compact
          listClassName=""
          onOpen={onOpen}
          active={active}
        />
      </div>
      <div className="flex min-h-0 flex-col pt-7">
        {gift.photo ? (
          <StagePhoto key={gift.id} giftId={gift.id} />
        ) : (
          <GiftPreview key={gift.id} giftId={gift.id} url={gift.url} className="flex-1" />
        )}
      </div>
    </div>
  );
}

/** A photo gift, big on the shared screen; click for the full-screen viewer with zoom. */
function StagePhoto({ giftId }: { giftId: string }) {
  const [viewing, setViewing] = useState(false);
  const src = giftPhotoPath(giftId);
  return (
    <div className="santa-browser flex min-h-0 flex-1 flex-col overflow-hidden">
      <button
        type="button"
        onClick={() => setViewing(true)}
        className="relative min-h-0 flex-1 cursor-zoom-in bg-[#14040a]"
        aria-label="Open the gift photo full screen"
      >
        <AuthedPhoto
          photoId={src}
          alt="The gift photo"
          fit="contain"
          className="absolute inset-0 size-full"
        />
      </button>
      {viewing && (
        <PhotoViewer photoIds={[src]} start={0} name="The gift" onClose={() => setViewing(false)} />
      )}
    </div>
  );
}

/** Who sent the card on screen: a mystery until HR reveals it, then their big moment. */
function SenderPanel({ card, drum, empty }: { card: Card | null; drum: boolean; empty: boolean }) {
  const sender = card?.gifts[0]?.sender;
  return (
    <div className="santa-card santa-card-trim shrink-0 p-4 text-center">
      {card && card.signed && sender ? (
        <div key={`${card.group}-signed`} className="santa-unmask">
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-(--santa-red) uppercase">
            {card.santa ? "🎅 The Secret Santa was…" : "🎁 This one was from…"}
          </p>
          <div className="mt-2 flex justify-center">
            <div className="rounded-full bg-(--santa-gold) p-1.5">
              <Avatar id={sender.avatarId} size={84} />
            </div>
          </div>
          <p className="santa-display mt-2 text-2xl leading-tight font-semibold text-(--santa-berry)">
            {sender.displayName}!
          </p>
          <p className="mt-0.5 text-sm font-semibold text-(--santa-red)">
            {card.santa ? "Ho ho ho! 🎄" : "What a sweetheart 💝"}
          </p>
        </div>
      ) : (
        <div key="mystery">
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-(--santa-red) uppercase">
            {card?.santa ? "🎅 Secret Santa" : card ? "🎁 Sent by" : "🎄 Under the tree"}
          </p>
          <div
            className={`mx-auto mt-2 grid size-24 place-items-center rounded-full bg-(--santa-berry) text-5xl font-black text-(--santa-gold) ${drum ? "santa-drum" : "santa-bob"}`}
            aria-hidden="true"
          >
            ?
          </div>
          <p className="santa-display mt-2 text-2xl leading-tight font-semibold text-(--santa-berry)">
            {card ? "Who could it be?" : empty ? "No gifts yet" : "Gifts are waiting"}
          </p>
          <p className="santa-muted mt-0.5 text-sm">
            {card
              ? "Let the room guess 🤔"
              : empty
                ? "Still a star of the village ⭐"
                : "Open the first one to begin"}
          </p>
        </div>
      )}
    </div>
  );
}

/** Every card for this person; opened ones can be clicked to look again. */
function CardList({
  cards,
  shown,
  onView,
  finished,
}: {
  cards: Card[];
  shown: number | null;
  onView: (group: number) => void;
  finished: boolean;
}) {
  const opened = cards.filter((c) => c.opened).length;
  return (
    <div className="santa-card-dark flex min-h-0 flex-1 flex-col p-3">
      <p className="shrink-0 px-1 text-xs font-extrabold tracking-[0.2em] text-(--santa-gold) uppercase">
        {finished ? "🎉 All revealed" : `🎁 ${opened} of ${cards.length} opened`}
      </p>
      {cards.length === 0 && (
        <p className="mt-2 px-1 text-sm text-(--santa-ice)/70">Nothing under the tree.</p>
      )}
      <ol className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-auto">
        {cards.map((card) => {
          const sender = card.gifts[0]!.sender;
          return (
            <li key={card.group}>
              <button
                type="button"
                disabled={!card.opened}
                onClick={() => onView(card.group)}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition ${
                  shown === card.group
                    ? "bg-[#fff]/15 ring-2 ring-(--santa-gold)"
                    : card.opened
                      ? "hover:bg-[#fff]/10"
                      : "opacity-80"
                }`}
              >
                <span className="relative shrink-0">
                  {card.signed ? (
                    <Avatar id={sender.avatarId} size={34} />
                  ) : (
                    <MiniBox opened={card.opened} santa={card.santa} />
                  )}
                  {card.santa && (
                    <span className="absolute -top-1.5 -right-1.5 text-xs" aria-hidden="true">
                      ⭐
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-(--santa-cream)">
                    {card.signed
                      ? sender.displayName
                      : card.santa
                        ? "Secret Santa gift"
                        : `Gift card ${card.group + 1}`}
                  </span>
                  <span className="block text-[11px] text-(--santa-ice)/70">
                    {card.gifts.length} {card.gifts.length === 1 ? "gift" : "gifts"} ·{" "}
                    {card.signed ? "revealed ✓" : card.opened ? "sender hidden" : "wrapped"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function MiniBox({ opened, santa }: { opened: boolean; santa: boolean }) {
  return (
    <svg viewBox="0 0 40 40" width="34" aria-hidden="true" className={opened ? "" : "santa-sway"}>
      <rect
        x="5"
        y="14"
        width="30"
        height="22"
        rx="3"
        fill={opened ? "#fff3e2" : santa ? "#c21f30" : "#1f6b45"}
      />
      {!opened && (
        <rect x="4" y="9" width="32" height="7" rx="2" fill={santa ? "#e0384a" : "#2a8456"} />
      )}
      <rect x="18" y={opened ? 14 : 9} width="4" height={opened ? 22 : 27} fill="#F4C96B" />
    </svg>
  );
}

function Intro({ cards, first }: { cards: Card[]; first: string }) {
  const gifts = cards.reduce((n, c) => n + c.gifts.length, 0);
  return (
    <div className="text-center">
      <div className="santa-bob flex items-end justify-center gap-3" aria-hidden="true">
        {cards.slice(0, 6).map((card, i) => (
          <svg key={card.group} viewBox="0 0 40 40" width={i === 0 ? 120 : 80}>
            <rect
              x="5"
              y="14"
              width="30"
              height="22"
              rx="3"
              fill={card.santa ? "#c21f30" : "#1f6b45"}
            />
            <rect
              x="4"
              y="9"
              width="32"
              height="7"
              rx="2"
              fill={card.santa ? "#e0384a" : "#2a8456"}
            />
            <rect x="18" y="9" width="4" height="27" fill="#F4C96B" />
          </svg>
        ))}
      </div>
      <p className="santa-display mt-5 text-5xl font-semibold text-(--santa-cream)">
        {gifts} {gifts === 1 ? "gift is" : "gifts are"} waiting for {first}!
      </p>
      <p className="mt-3 text-xl text-(--santa-ice)">
        {cards[0]?.santa ? "First up: the Secret Santa gift. 🎅" : "Let's start unwrapping! 🎁"}
      </p>
    </div>
  );
}

/** HR only: every card with its sender and links, whatever the screen has shown so far. */
function PeekPanel({ cards }: { cards: Card[] }) {
  return (
    <aside className="santa-card min-h-0 overflow-auto p-4" aria-label="HR peek">
      <p className="rounded-lg bg-(--santa-gold) px-3 py-2 text-xs font-bold text-(--santa-night)">
        👀 For HR only. Stop sharing your screen before opening this.
      </p>
      {cards.length === 0 && <p className="santa-muted mt-3 text-sm">No gifts.</p>}
      <ol className="mt-3 space-y-3">
        {cards.map((card) => (
          <li key={card.group} className="rounded-xl bg-[#fff] p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Avatar id={card.gifts[0]!.sender.avatarId} size={30} />
              <p className="min-w-0 truncate text-sm font-bold text-(--santa-berry)">
                {card.santa ? "⭐ " : ""}
                {card.gifts[0]!.sender.displayName}
              </p>
              <span className="santa-muted ml-auto shrink-0 text-[11px]">
                {card.opened ? (card.signed ? "Shown" : "Opened") : "Wrapped"}
              </span>
            </div>
            <ul className="mt-2 space-y-1.5">
              {card.gifts.map((g) => (
                <li key={g.id} className="text-xs">
                  {g.photo ? (
                    <div className="size-14 overflow-hidden rounded-lg bg-(--santa-ice)">
                      <AuthedPhoto photoId={giftPhotoPath(g.id)} alt="" className="size-full" />
                    </div>
                  ) : g.url ? (
                    <a
                      href={g.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="line-clamp-2 font-semibold [overflow-wrap:anywhere] text-(--santa-red) underline"
                    >
                      {g.url}
                    </a>
                  ) : (
                    <p className="santa-muted">Photo removed by HR</p>
                  )}
                  <p className="santa-muted line-clamp-2 [overflow-wrap:anywhere]">{g.message}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** A big present, shaking, then popping its lid. */
function Unwrapping() {
  return (
    <div className="flex flex-col items-center" role="status">
      <div className="santa-shake relative">
        <svg viewBox="0 0 200 180" width="260" aria-hidden="true">
          <rect x="30" y="70" width="140" height="100" rx="8" fill="#c21f30" />
          <rect x="92" y="70" width="16" height="100" fill="#f4c96b" />
          <g className="santa-lid-pop">
            <rect x="22" y="50" width="156" height="28" rx="6" fill="#e0384a" />
            <rect x="92" y="50" width="16" height="28" fill="#f4c96b" />
          </g>
        </svg>
        <Bow size={120} className="santa-lid-pop absolute top-[-1.4rem] left-1/2 -ml-[60px]" />
      </div>
      <p className="santa-display mt-3 text-3xl font-semibold text-(--santa-gold)">Unwrapping…</p>
    </div>
  );
}

function Drumroll({ santa }: { santa: boolean }) {
  return (
    <div className="text-center" role="status">
      <p className="santa-drum text-8xl" aria-hidden="true">
        🥁
      </p>
      <p className="santa-display mt-4 text-5xl font-semibold text-(--santa-cream)">
        {santa ? "And the Secret Santa is" : "And this one is from"}
        <span className="santa-dots" aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="text-center">
      <p className="text-6xl" aria-hidden="true">
        🎄
      </p>
      <h2 className="santa-display mt-3 text-4xl font-semibold text-(--santa-gold)">{title}</h2>
      <p className="mt-2 text-lg text-(--santa-ice)">{text}</p>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { PublicProfile, ReceivedGifts, RevealPoolEntry } from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { Confetti } from "../components/confetti";
import { FullscreenButton } from "../components/fullscreen-button";
import { Modal } from "../components/modal";
import { ReceivedGiftsView } from "../components/received-gifts";
import { ApiError, api } from "../lib/api";
import { sleep, useRevealConsole } from "../lib/use-reveal";

export function RevealPage() {
  return (
    <AppShell admin stage>
      <Lineup />
    </AppShell>
  );
}

const STAGE = "/santa/reveal/stage";

// Only ever called from click handlers, never while rendering.
const stamp = () => Date.now();
const randomIndex = (length: number) => Math.floor(Math.random() * length);

/** One line about someone for their card, from their profile answers. */
function snippet(profile: PublicProfile | undefined): string {
  if (!profile) return "";
  const { prompts, description } = profile;
  if (prompts.interests.trim()) return `Into ${prompts.interests.trim()}`;
  if (prompts.comfortFood.trim()) return `Runs on ${prompts.comfortFood.trim()}`;
  if (prompts.comfortMovie.trim()) return `Rewatches ${prompts.comfortMovie.trim()}`;
  return description.trim();
}

/**
 * HR's reveal lineup: everyone as a card, a lucky draw to pick who's next (or click a card), then
 * on to the stage. The server decides the draw first; the roulette only plays it out.
 */
function Lineup() {
  const router = useRouter();
  const autoDraw = useSearchParams().get("draw") === "1";
  const { state, error, busy, call, onStage } = useRevealConsole();
  const [profiles, setProfiles] = useState<Map<string, PublicProfile>>(new Map());
  const [lit, setLit] = useState<string | null>(null);
  const [winner, setWinner] = useState<RevealPoolEntry | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [burst, setBurst] = useState(0);
  const [looking, setLooking] = useState<RevealPoolEntry | null>(null);
  const drawingRef = useRef(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    api<PublicProfile[]>("/api/participants")
      .then((list) => setProfiles(new Map(list.map((p) => [p.id, p]))))
      .catch(() => undefined);
  }, []);

  const pool = useMemo(() => state?.pool ?? [], [state]);
  const revealed = pool.filter((p) => p.status === "revealed").length;
  const allDone = pool.length > 0 && revealed === pool.length;
  const current = state?.current ?? null;
  const midReveal = current !== null && current.next.type !== "none";

  function start(): boolean {
    if (drawingRef.current) return false;
    drawingRef.current = true;
    setDrawing(true);
    return true;
  }
  function stop() {
    drawingRef.current = false;
    setDrawing(false);
  }

  function land(entry: RevealPoolEntry) {
    setLit(entry.id);
    setWinner(entry);
    setBurst(stamp());
    stop();
  }

  async function luckyDraw() {
    if (!state?.open) return;
    const candidates = pool.filter((p) => p.status !== "revealed");
    if (candidates.length === 0 || !start()) return;
    setWinner(null);
    const result = await call("/api/admin/reveal/select", { onStage });
    const chosenId = result?.current?.recipient.id;
    const chosen = result?.pool.find((p) => p.id === chosenId);
    if (!chosen) {
      stop();
      return;
    }
    // The roulette: a light hops between the cards, slowing down, and stops on the winner.
    const hops = candidates.length > 1 ? 26 : 1;
    let previous = "";
    for (let i = 0; i < hops - 1; i++) {
      const others = candidates.filter((c) => c.id !== previous);
      previous = others[randomIndex(others.length)]!.id;
      setLit(previous);
      await sleep(55 + Math.pow(i / hops, 3) * 480);
    }
    land(chosen);
  }

  async function pick(entry: RevealPoolEntry) {
    if (entry.status === "current") {
      router.push(STAGE);
      return;
    }
    if (entry.status === "revealed") {
      setLooking(entry);
      return;
    }
    if (!start()) return;
    const result = await call("/api/admin/reveal/select", { recipientId: entry.id, onStage });
    if (result) land(entry);
    else stop();
  }

  // Arriving from the stage's "Next lucky draw": the draw starts by itself.
  useEffect(() => {
    if (!autoDraw || !state || autoStarted.current) return;
    autoStarted.current = true;
    const id = window.setTimeout(() => void luckyDraw(), 600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the state first arrives
  }, [autoDraw, state]);

  if (!state) {
    return (
      <p role="status" className="pt-6 text-(--santa-ice)">
        {error ?? "Setting up the stage…"}
      </p>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-var(--santa-chrome))] min-h-[34rem] flex-col gap-4 pt-1">
      <Confetti burst={burst} />
      <div className="flex items-center gap-5">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-gold)">
            The Great Reveal
          </h1>
          <div className="mt-1.5 flex items-center gap-3">
            <div className="h-2 w-48 overflow-hidden rounded-full bg-[#fff]/10">
              <div
                className="h-full rounded-full bg-(--santa-gold) transition-[width] duration-700"
                style={{ width: `${pool.length ? (revealed / pool.length) * 100 : 0}%` }}
              />
            </div>
            <span className="text-sm text-(--santa-ice)">
              {revealed} of {pool.length} revealed
            </span>
          </div>
        </div>
        {error && (
          <span role="alert" className="text-sm font-semibold text-[#ffb4b4]">
            {error}
          </span>
        )}
        <div className="ml-auto flex items-center gap-3">
          {midReveal && !drawing && (
            <Link href={STAGE} className="santa-btn santa-btn-ghost">
              {current.recipient.displayName.split(" ")[0]} is on stage →
            </Link>
          )}
          <FullscreenButton />
          <button
            type="button"
            className="santa-btn santa-btn-gold santa-lucky px-7 text-lg"
            disabled={busy || drawing || !state.open || allDone}
            onClick={() => void luckyDraw()}
          >
            🎲 Lucky draw
          </button>
        </div>
      </div>

      {!state.open ? (
        <Notice
          title="The stage opens at the live reveal"
          text="Pin the phase to “The live reveal is on” in Event settings to rehearse."
        />
      ) : allDone ? (
        <Notice title="Everyone has been revealed! 🎉" text="What a Christmas. Thank you, elves!" />
      ) : (
        <p className="text-sm text-(--santa-ice)/75">
          Press <strong>Lucky draw</strong> to let fate choose, or click someone to bring them on
          stage. Click someone revealed to look at their gifts again.
        </p>
      )}

      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-3 overflow-auto p-2 pb-4">
        {pool.map((entry) => {
          const done = entry.status === "revealed";
          // Mid-roulette the server already knows the winner; don't spoil it before the light lands.
          const spotlit = entry.status === "current" && !drawing;
          return (
            <li key={entry.id}>
              <button
                type="button"
                disabled={busy || drawing || !state.open}
                onClick={() => void pick(entry)}
                data-lit={lit === entry.id && drawing}
                data-winner={winner?.id === entry.id}
                data-done={done}
                className="santa-lineup-card flex h-full w-full flex-col items-center p-3 text-center"
              >
                <span
                  className={`mb-1 rounded-full px-2 py-px text-[10px] font-extrabold tracking-wider uppercase ${
                    done
                      ? "bg-(--santa-berry)/10 text-(--santa-berry)"
                      : spotlit
                        ? "bg-(--santa-red) text-[#fff]"
                        : "invisible"
                  }`}
                >
                  {done ? "✓ Revealed" : spotlit ? "On stage" : "Waiting"}
                </span>
                <div className={done ? "opacity-50 grayscale" : ""}>
                  <Avatar id={entry.avatarId} size={64} />
                </div>
                <p className="santa-display mt-2 text-base leading-tight font-semibold text-(--santa-berry)">
                  {entry.displayName || "Mystery elf"}
                </p>
                <p className="santa-muted mt-1 line-clamp-2 text-xs">
                  {done ? "🎁 See their gifts" : snippet(profiles.get(entry.id))}
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      {winner && (
        <Modal label="Lucky draw result" onClose={() => setWinner(null)}>
          <div className="text-center">
            <p className="text-sm font-extrabold tracking-[0.3em] text-(--santa-gold) uppercase">
              🎲 The lucky draw says…
            </p>
            <div className="mt-5 flex justify-center">
              <div className="rounded-full bg-(--santa-cream) p-1.5 ring-4 ring-(--santa-gold)">
                <Avatar id={winner.avatarId} size={120} />
              </div>
            </div>
            <p className="santa-display mt-4 text-5xl font-semibold">{winner.displayName}!</p>
            <div className="mt-7 flex justify-center gap-3">
              <button
                type="button"
                className="santa-btn santa-btn-ghost"
                onClick={() => setWinner(null)}
              >
                Not yet
              </button>
              <Link href={STAGE} className="santa-btn santa-btn-gold px-7 text-lg">
                🎭 Take {winner.displayName.split(" ")[0]} to the stage
              </Link>
            </div>
          </div>
        </Modal>
      )}
      {looking && <RecipientGifts entry={looking} onClose={() => setLooking(null)} />}
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="santa-card-dark px-6 py-4 text-center">
      <p className="santa-display text-2xl font-semibold text-(--santa-gold)">{title}</p>
      <p className="mt-1 text-(--santa-ice)">{text}</p>
    </div>
  );
}

/** HR looking back at someone already revealed: every card, with senders. */
function RecipientGifts({ entry, onClose }: { entry: RevealPoolEntry; onClose: () => void }) {
  const [data, setData] = useState<ReceivedGifts | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<ReceivedGifts>(`/api/admin/reveal/recipient/${entry.id}`).then(setData, (err: unknown) =>
      setError(err instanceof ApiError ? err.message : "Couldn't load their gifts."),
    );
  }, [entry.id]);
  return (
    <Modal label={`${entry.displayName}'s gifts`} onClose={onClose} wide>
      <div className="mb-8 flex items-center gap-4">
        <Avatar id={entry.avatarId} size={64} />
        <div>
          <p className="text-xs font-extrabold tracking-[0.25em] text-(--santa-gold) uppercase">
            ✓ Revealed
          </p>
          <h2 className="santa-display text-3xl font-semibold">Gifts for {entry.displayName}</h2>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Unwrapping…</p>}
      {data && <ReceivedGiftsView data={data} />}
    </Modal>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { COMPANY } from "../lib/brand";
import { useMusic } from "../lib/music";

const OPEN_MS = 1700;
/** How far the rope has to come down, in pixels, before the curtains open. */
const PULL_PX = 70;
const MAX_PULL_PX = 140;

export type CurtainState = "closed" | "opening" | "open";

/**
 * Red velvet stage curtains over the entrance. Nothing is remembered: everyone pulls them on every
 * visit, except people who are already logged in, for whom they open by themselves. Opening them by
 * hand is the click that starts the music (browsers allow sound only after one).
 */
export function useCurtain({ enabled, loggedIn }: { enabled: boolean; loggedIn: boolean }) {
  const [phase, setPhase] = useState<CurtainState>("closed");
  const state: CurtainState = !enabled || (loggedIn && phase === "closed") ? "open" : phase;
  const { play, setButtonHidden } = useMusic();
  const timer = useRef<number | undefined>(undefined);
  const opened = useRef(false);

  useEffect(() => {
    setButtonHidden(state === "closed");
    return () => setButtonHidden(false);
  }, [state, setButtonHidden]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const open = useCallback(() => {
    // A pull and the click that ends it can both arrive: open once.
    if (opened.current) return;
    opened.current = true;
    play();
    setPhase("opening");
    timer.current = window.setTimeout(() => setPhase("open"), OPEN_MS);
  }, [play]);

  return { state, open };
}

export function Curtain({
  state,
  onOpen,
  eventName,
  dates,
}: {
  state: CurtainState;
  onOpen: () => void;
  eventName: string;
  dates: string | null;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (state === "closed") button.current?.focus();
  }, [state]);

  return (
    <div className="santa-curtain" data-state={state}>
      <div className="santa-curtain-panel santa-curtain-left" />
      <div className="santa-curtain-panel santa-curtain-right" />
      <div className="santa-valance" aria-hidden="true" />

      {state !== "open" && (
        <div className="santa-curtain-call" role="dialog" aria-label="Welcome">
          <div className="santa-plaque">
            <p className="text-sm font-bold uppercase tracking-[0.35em] text-(--santa-gold)">
              ✦ {COMPANY} presents ✦
            </p>
            <h1 className="santa-display mt-3 text-5xl leading-tight font-semibold text-(--santa-cream)">
              {eventName}
            </h1>
            {dates && <p className="mt-2 text-lg text-(--santa-ice)">{dates}</p>}
            <button
              ref={button}
              type="button"
              onClick={onOpen}
              className="santa-btn santa-btn-gold mt-7 px-8 text-lg"
            >
              🎄 Open the curtains
            </button>
            <p className="mt-4 text-sm text-(--santa-ice)/80">
              🔔 Sound on! There&rsquo;s music behind the curtain.
            </p>
          </div>
          <Rope onPull={onOpen} />
        </div>
      )}
    </div>
  );
}

/** A gold pull cord: drag it down (or just click it) to open the curtains. */
function Rope({ onPull }: { onPull: () => void }) {
  const [drop, setDrop] = useState(0);
  const startY = useRef<number | null>(null);

  function down(e: PointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (startY.current === null) return;
    const next = Math.min(Math.max(e.clientY - startY.current, 0), MAX_PULL_PX);
    setDrop(next);
    if (next >= PULL_PX) onPull();
  }
  function up() {
    startY.current = null;
    setDrop(0);
  }

  return (
    <button
      type="button"
      className="santa-rope"
      data-dragging={drop > 0}
      style={drop > 0 ? { transform: `translateY(${drop}px)` } : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={onPull}
      aria-label="Pull the rope to open the curtains"
      tabIndex={-1}
    >
      <span className="santa-rope-cord" />
      <span className="santa-rope-tassel" />
      <span className="santa-rope-hint">Pull me</span>
    </button>
  );
}

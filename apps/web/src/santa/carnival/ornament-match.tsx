"use client";

import { useEffect, useRef, useState } from "react";
import { ORNAMENT_MATCH, ornamentMatchScore } from "@side-bits/santa-shared";

const FACES = ["🎄", "⭐", "🔔", "🎁", "❄️", "🦌", "🍪", "🧦"].slice(0, ORNAMENT_MATCH.pairs);
const MISMATCH_MS = 750;

interface Card {
  id: number;
  face: string;
}

function shuffled(): Card[] {
  const cards = [...FACES, ...FACES].map((face, id) => ({ id, face }));
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return cards;
}

/** Memory game: turn two cards at a time and find every pair. The server times the round. */
export function OrnamentMatch({ onFinish }: { onFinish: (misses: number) => void }) {
  const [cards] = useState(shuffled);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [misses, setMisses] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const finished = matched.size === FACES.length;
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [finished]);

  useEffect(() => {
    if (!finished) return;
    const id = setTimeout(() => finishRef.current(misses), 700);
    return () => clearTimeout(id);
  }, [finished, misses]);

  // A wrong pair stays face up for a moment, then turns back over.
  useEffect(() => {
    if (open.length !== 2) return;
    const id = setTimeout(() => {
      setMisses((m) => m + 1);
      setOpen([]);
    }, MISMATCH_MS);
    return () => clearTimeout(id);
  }, [open]);

  const flip = (index: number) => {
    const face = cards[index]!.face;
    if (open.length >= 2 || open.includes(index) || matched.has(face)) return;
    const first = open[0];
    if (first !== undefined && cards[first]!.face === face) {
      setMatched((m) => new Set(m).add(face));
      setOpen([]);
      return;
    }
    setOpen([...open, index]);
  };

  const elapsed = now - startedAt;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <div className="flex gap-6 text-sm font-bold text-(--santa-ice)">
        <span>⏱ {Math.floor(elapsed / 1000)}s</span>
        <span>✗ {misses} missed</span>
        <span className="text-(--santa-gold)">
          ≈ {ornamentMatchScore(elapsed, misses).toLocaleString()} pts
        </span>
      </div>
      <div
        className="grid aspect-square h-full max-h-[26rem] min-h-0 grid-cols-4 gap-3"
        role="grid"
        aria-label="Ornament cards"
      >
        {cards.map((card, index) => {
          const shown = open.includes(index) || matched.has(card.face);
          const done = matched.has(card.face);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => flip(index)}
              aria-label={shown ? card.face : "Hidden card"}
              disabled={done}
              className="santa-match-card relative"
              data-shown={shown}
            >
              <span className="santa-match-face santa-match-back" aria-hidden>
                ✦
              </span>
              <span
                className={`santa-match-face santa-match-front ${done ? "opacity-60" : ""}`}
                aria-hidden
              >
                {card.face}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

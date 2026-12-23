"use client";

import { useState } from "react";
import Link from "next/link";

const BOXES = [
  { x: 4, y: 52, w: 34, h: 26, body: "#B8323C", ribbon: "#F4C96B" },
  { x: 42, y: 50, w: 30, h: 28, body: "#2E7D5B", ribbon: "#FFF8EA" },
  { x: 76, y: 56, w: 28, h: 22, body: "#F4C96B", ribbon: "#8F1D2C" },
  { x: 16, y: 30, w: 28, h: 22, body: "#EAF4F0", ribbon: "#B8323C" },
  { x: 50, y: 28, w: 32, h: 22, body: "#7FB2FF", ribbon: "#FFF8EA" },
  { x: 86, y: 38, w: 20, h: 18, body: "#FF9FD0", ribbon: "#2E7D5B" },
  { x: 30, y: 10, w: 26, h: 20, body: "#8F1D2C", ribbon: "#F4C96B" },
  { x: 60, y: 8, w: 24, h: 20, body: "#5FD39A", ribbon: "#8F1D2C" },
  // Boxes 9-12: smaller ones tucked into the gaps so the pile keeps its size.
  { x: 2, y: 38, w: 13, h: 14, body: "#F4C96B", ribbon: "#2E7D5B" },
  { x: 88, y: 22, w: 16, h: 16, body: "#B8323C", ribbon: "#FFF8EA" },
  { x: 14, y: 16, w: 15, h: 14, body: "#2E7D5B", ribbon: "#F4C96B" },
  { x: 27, y: 62, w: 18, h: 16, body: "#FF9FD0", ribbon: "#8F1D2C" },
];

/**
 * Wrapped boxes that grow as gifts arrive. No numbers and no senders: clicking it before the
 * reveal only shows a festive "come back later" note.
 */
export function GiftPile({
  boxes,
  size = 120,
  label = "gifts",
  emptyText,
  interactive = true,
  unlockedHref,
}: {
  boxes: number;
  size?: number;
  /** Whose pile, for screen readers, e.g. "Asha's gifts". */
  label?: string;
  emptyText?: string;
  /** Off inside links or cards that are already clickable. */
  interactive?: boolean;
  /** After the reveal, the pile links to the gifts instead of the "wrapped tight" note. */
  unlockedHref?: string;
}) {
  const [note, setNote] = useState(false);
  if (boxes <= 0) {
    return emptyText ? <p className="text-sm opacity-75">{emptyText}</p> : null;
  }
  const shown = BOXES.slice(0, boxes);
  const art = (
    <svg viewBox="0 0 110 80" width={size} height={(size * 80) / 110} aria-hidden="true">
      {shown.map((b, i) => (
        <g
          key={i}
          className="santa-pile-box santa-pop"
          style={{
            animationDelay: `${i * 70}ms`,
            transformOrigin: `${b.x + b.w / 2}px ${b.y + b.h}px`,
          }}
        >
          <rect
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx="2.5"
            fill={b.body}
            stroke="#0D2B25"
            strokeOpacity="0.15"
          />
          <rect x={b.x + b.w / 2 - 2.5} y={b.y} width="5" height={b.h} fill={b.ribbon} />
          <rect
            x={b.x}
            y={b.y + b.h / 2 - 2}
            width={b.w}
            height="4"
            fill={b.ribbon}
            opacity="0.9"
          />
          <path
            d={`M${b.x + b.w / 2} ${b.y} q-7 -8 -9 -1 q4 3 9 1 q5 2 9 -1 q-2 -7 -9 1`}
            fill={b.ribbon}
          />
        </g>
      ))}
    </svg>
  );
  if (unlockedHref) {
    return (
      <Link
        href={unlockedHref}
        className="santa-pile inline-block rounded-xl"
        aria-label={`${label}: open them`}
      >
        {art}
      </Link>
    );
  }
  if (!interactive) {
    return (
      <span
        className="santa-pile inline-block"
        role="img"
        aria-label={`${label}: some wrapped gifts are waiting`}
      >
        {art}
      </span>
    );
  }
  return (
    <div className="relative inline-block">
      <button
        type="button"
        className="santa-pile rounded-xl"
        aria-label={`${label}: some wrapped gifts are waiting. They open at the reveal.`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setNote((v) => !v);
        }}
      >
        {art}
      </button>
      {note && (
        <p
          role="status"
          className="absolute top-full left-1/2 z-10 mt-1 w-56 -translate-x-1/2 rounded-xl bg-(--santa-night) px-3 py-2 text-center text-xs font-semibold text-(--santa-cream) shadow-lg"
        >
          These gifts are wrapped tight. Come back during the reveal! 🎁
        </p>
      )}
    </div>
  );
}

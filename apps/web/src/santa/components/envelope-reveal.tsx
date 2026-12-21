"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { AssignmentView } from "@side-bits/santa-shared";
import { ApiError, api, send } from "../lib/api";
import { Avatar } from "./avatar";
import { Confetti } from "./confetti";

export function EnvelopeArt({ open = false, width = 220 }: { open?: boolean; width?: number }) {
  return (
    <div className="santa-envelope relative" data-open={open} style={{ width, perspective: 600 }}>
      <svg viewBox="0 0 200 140" width={width} aria-hidden="true" className="relative">
        {/* Letter, which slides up out of the envelope. */}
        <g className="santa-envelope-letter">
          <rect x="22" y="22" width="156" height="104" rx="6" fill="#FFFFFF" />
          <path
            d="M44 52 H156 M44 66 H140 M44 80 H150"
            stroke="#E5D9C0"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="100" cy="104" r="8" fill="#F4C96B" />
        </g>
        <path
          d="M8 40 L100 96 L192 40 L192 130 Q192 136 186 136 L14 136 Q8 136 8 130 Z"
          fill="#F7EEDC"
          stroke="#E5D9C0"
          strokeWidth="2"
        />
        <path d="M8 136 L84 84 M192 136 L116 84" stroke="#E5D9C0" strokeWidth="2" />
      </svg>
      <svg
        viewBox="0 0 200 140"
        width={width}
        aria-hidden="true"
        className="santa-envelope-flap absolute top-0 left-0"
      >
        <path
          d="M8 40 Q8 34 14 34 L186 34 Q192 34 192 40 L100 98 Z"
          fill="#FBF3E4"
          stroke="#E5D9C0"
          strokeWidth="2"
        />
        {!open && (
          <g>
            <circle cx="100" cy="92" r="15" fill="#B8323C" />
            <path
              d="M93 88 l7 9 l7 -9"
              fill="none"
              stroke="#F4C96B"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Full-screen moment for opening the envelope. The server records the opening and only then
 * does the recipient card appear.
 */
export function EnvelopeReveal({
  onOpened,
  onClose,
}: {
  onOpened: (view: AssignmentView) => void;
  onClose: () => void;
}) {
  const [stage, setStage] = useState<"sealed" | "opening" | "revealed">("sealed");
  const [view, setView] = useState<AssignmentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function open() {
    setError(null);
    setStage("opening");
    try {
      const [result] = await Promise.all([
        api<AssignmentView>("/api/assignments/me/open", send("POST")),
        new Promise((r) => setTimeout(r, 1100)), // let the flap and letter play
      ]);
      setView(result);
      setStage("revealed");
      setBurst(Date.now());
      onOpened(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "The envelope is stuck. Please try again.");
      setStage("sealed");
    }
  }

  const recipient = view?.recipient;
  // Portalled to the Santa root (not transformed, but carries the colours and fonts) so the
  // animated cards around the button can't trap this fixed overlay.
  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Your Secret Santa envelope"
      tabIndex={-1}
      className="fixed inset-0 z-50 grid place-items-center bg-(--santa-night)/85 backdrop-blur-sm outline-none"
    >
      <Confetti burst={burst} />
      <div className="flex flex-col items-center text-center">
        {stage !== "revealed" || !recipient ? (
          <>
            <p className="santa-display text-3xl font-semibold text-(--santa-gold)">
              A letter from the North Pole
            </p>
            <p className="mt-1 text-(--santa-ice)">
              Inside is the name of the colleague you&apos;ll be gifting.
            </p>
            <div className="mt-20 mb-8">
              <EnvelopeArt open={stage === "opening"} width={300} />
            </div>
            {error && (
              <p role="alert" className="mb-3 font-semibold text-[#ffb4b4]">
                {error}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                className="santa-btn santa-btn-primary px-8 text-lg"
                onClick={() => void open()}
                disabled={stage === "opening"}
              >
                {stage === "opening" ? "Breaking the seal…" : "Break the seal"}
              </button>
              <button
                type="button"
                className="santa-btn santa-btn-ghost text-(--santa-ice)"
                onClick={onClose}
                disabled={stage === "opening"}
              >
                Not yet
              </button>
            </div>
          </>
        ) : (
          <div className="santa-flip-in santa-card w-[26rem] p-8" aria-live="polite">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-(--santa-red)">
              You are the Secret Santa for
            </p>
            <div className="mt-5 flex justify-center">
              <Avatar id={recipient.avatarId} size={120} />
            </div>
            <h2 className="santa-display mt-4 text-4xl font-semibold text-(--santa-berry)">
              {recipient.displayName || "A mystery elf"}
            </h2>
            <p className="santa-muted mt-2 line-clamp-3">
              {recipient.description ||
                "They haven't written much yet. Time to do some detective work!"}
            </p>
            <p className="mt-4 text-sm font-semibold text-(--santa-berry)">
              Keep it secret. Keep it festive. 🤫
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/santa/gifts" className="santa-btn santa-btn-primary">
                Prepare their gift
              </Link>
              <Link
                href={`/santa/people/view?id=${recipient.id}`}
                className="santa-btn santa-btn-quiet"
              >
                See their profile
              </Link>
            </div>
            <button type="button" className="santa-muted mt-4 text-sm underline" onClick={onClose}>
              Close
            </button>
          </div>
        )}
      </div>
    </div>,
    document.querySelector(".santa") ?? document.body,
  );
}

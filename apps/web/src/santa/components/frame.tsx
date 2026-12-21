"use client";

import { useState, type ReactNode } from "react";
import { Snowfall } from "./ambient";
import { SnowyGround } from "./decor";
import { MusicProvider } from "../lib/music";
import { useSession } from "../lib/session";

function CopyLinkButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="santa-btn santa-btn-gold"
      onClick={() => {
        navigator.clipboard
          ?.writeText(window.location.href)
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
    >
      {copied ? "Link copied!" : "Copy link"}
    </button>
  );
}

function Holding({
  className,
  title,
  body,
  action,
}: {
  className: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={`${className} min-h-dvh flex-col items-center justify-center gap-5 p-8 text-center`}
    >
      <svg viewBox="0 0 120 100" width="150" aria-hidden="true">
        <rect
          x="10"
          y="12"
          width="100"
          height="64"
          rx="6"
          fill="#0D2B25"
          stroke="#F4C96B"
          strokeWidth="3"
        />
        <path d="M60 22 L76 52 L44 52 Z" fill="#2E7D5B" />
        <path d="M60 34 L82 66 L38 66 Z" fill="#2E7D5B" />
        <circle cx="60" cy="20" r="3.5" fill="#F4C96B" />
        <circle cx="54" cy="48" r="2.5" fill="#E5484D" />
        <circle cx="66" cy="58" r="2.5" fill="#F4C96B" />
        <rect x="40" y="80" width="40" height="6" rx="3" fill="#F4C96B" />
      </svg>
      <h1 className="santa-display max-w-md text-3xl font-semibold text-(--santa-gold)">{title}</h1>
      <p className="max-w-sm text-lg text-(--santa-ice)">{body}</p>
      {action}
    </div>
  );
}

function WakingNotice() {
  const { serverWaking } = useSession();
  if (!serverWaking) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-(--santa-cream) px-5 py-3 text-sm font-semibold text-(--santa-night) shadow-xl"
    >
      ❄️ Waking up the North Pole server… the first visit can take up to a minute.
    </div>
  );
}

/** Background, snow, music, the "waking up" notice and the desktop-only gate for every Santa page. */
export function SantaFrame({ children }: { children: ReactNode }) {
  return (
    <div className="santa">
      <Snowfall />
      <SnowyGround />
      <Holding
        className="santa-gate-mobile"
        title="The Christmas magic happens on a bigger screen!"
        body="Please open this website on laptop or desktop to join the Secret Santa celebration."
        action={<CopyLinkButton />}
      />
      <Holding
        className="santa-gate-narrow"
        title="Make a little more room for the magic"
        body="This window is a bit narrow. Widen your browser window (or zoom out) to step into the Christmas village."
      />
      <div className="santa-app">
        <MusicProvider>{children}</MusicProvider>
      </div>
      <WakingNotice />
    </div>
  );
}

"use client";

import { useState } from "react";
import { normalizeGiftUrl } from "@side-bits/santa-shared";

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** The player page for links whose normal page refuses to be framed (YouTube, Vimeo, Spotify). */
function embedUrl(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "music.youtube.com") {
    const id =
      url.searchParams.get("v") ??
      url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ??
      null;
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = url.pathname.match(/^\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "open.spotify.com") {
    const match = url.pathname.match(
      /^\/(?:intl-[\w-]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/,
    );
    return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : null;
  }
  return null;
}

/** Big sites that never allow being shown inside another page. */
const NO_FRAMES =
  /(^|\.)(github\.com|google\.com|x\.com|twitter\.com|instagram\.com|facebook\.com|linkedin\.com|amazon\.\w+|flipkart\.com|reddit\.com|netflix\.com|primevideo\.com|hotstar\.com|whatsapp\.com|stackoverflow\.com|pinterest\.com|music\.apple\.com|chatgpt\.com|openai\.com)$/;

export interface Preview {
  /** The link the gift points to (opened by the "Open site" button). */
  url: string;
  host: string;
  /** What to load in the frame, or null when the site won't allow it. */
  frame: string | null;
  /** True for a provider's own player (YouTube, Spotify…), which always loads. */
  player: boolean;
}

export function previewOf(raw: string): Preview | null {
  const normalized = normalizeGiftUrl(raw);
  if (!normalized.ok) return null;
  const url = parse(normalized.url);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  const embed = embedUrl(url);
  return {
    url: normalized.url,
    host,
    frame: embed ?? (url.protocol === "https:" && !NO_FRAMES.test(host) ? normalized.url : null),
    player: embed !== null,
  };
}

/**
 * A small browser window showing the gift without leaving the village. The title bar opens the
 * real site in a new tab. Some sites refuse to be framed; those get a big "Open" button instead.
 */
export function GiftPreview({ url, className = "" }: { url: string; className?: string }) {
  const preview = previewOf(url);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (!preview) return null;
  const ready = loaded === preview.frame;
  return (
    <div className={`santa-browser flex min-h-0 flex-col overflow-hidden ${className}`}>
      <a
        href={preview.url}
        target="_blank"
        rel="noopener noreferrer"
        className="santa-browser-bar group flex shrink-0 items-center gap-2 px-3 py-2"
        title="Open the full site in a new tab"
      >
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-full bg-[#fff] px-3 py-1 text-xs text-(--santa-muted)">
          🔒 {preview.host}
        </span>
        <span className="shrink-0 rounded-full bg-(--santa-red) px-3 py-1 text-xs font-bold text-[#fff] group-hover:bg-(--santa-berry)">
          Open site ↗
        </span>
      </a>
      <div className="relative min-h-0 flex-1 bg-[#fff]">
        {preview.frame ? (
          <>
            {!ready && (
              <p className="santa-muted absolute inset-0 grid place-items-center text-sm">
                Loading the gift…
              </p>
            )}
            <iframe
              key={preview.frame}
              src={preview.frame}
              title={`Preview of ${preview.host}`}
              className="relative size-full border-0"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              // Only our origin, never the page path; YouTube refuses to play without it.
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
              onLoad={() => setLoaded(preview.frame)}
            />
            {!preview.player && (
              <p className="santa-muted pointer-events-none absolute right-2 bottom-1.5 rounded-full bg-[#fff]/90 px-2 py-0.5 text-[10px]">
                Blank? The site may block previews: use Open site ↗
              </p>
            )}
          </>
        ) : (
          <div className="grid size-full place-items-center p-6 text-center">
            <div>
              <p className="text-5xl" aria-hidden="true">
                🎁
              </p>
              <p className="santa-display mt-2 text-xl font-semibold text-(--santa-berry)">
                {preview.host} doesn’t allow previews
              </p>
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="santa-btn santa-btn-primary mt-4"
              >
                Open the gift ↗
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { normalizeGiftUrl, type LinkPreview } from "@side-bits/santa-shared";
import { api } from "../lib/api";

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

const enc = encodeURIComponent;

/**
 * The provider's own player or embed page, for links whose normal page refuses to be framed.
 * These always load in a frame, so they skip the server check.
 */
export function embedUrl(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m|mobile)\./, "");
  const path = url.pathname;
  if (host === "youtu.be") {
    const id = path.slice(1).split("/")[0];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "music.youtube.com") {
    const id =
      url.searchParams.get("v") ?? path.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null;
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "vimeo.com") {
    const id = path.match(/^\/(\d+)/)?.[1];
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "dailymotion.com") {
    const id = path.match(/^\/video\/(\w+)/)?.[1];
    return id ? `https://www.dailymotion.com/embed/video/${id}` : null;
  }
  if (host === "open.spotify.com") {
    const match = path.match(
      /^\/(?:intl-[\w-]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/,
    );
    return match ? `https://open.spotify.com/embed/${match[1]}/${match[2]}` : null;
  }
  if (host === "music.apple.com" && path.length > 1) return `https://embed.music.apple.com${path}`;
  if (host === "podcasts.apple.com" && path.length > 1)
    return `https://embed.podcasts.apple.com${path}`;
  if (host === "soundcloud.com" && path.split("/").filter(Boolean).length >= 2)
    return `https://w.soundcloud.com/player/?url=${enc(url.toString())}&visual=true`;
  if (host === "instagram.com") {
    const match = path.match(/^\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/);
    return match ? `https://www.instagram.com/${match[1]}/${match[2]}/embed` : null;
  }
  if (host === "tiktok.com") {
    const id = path.match(/\/video\/(\d+)/)?.[1];
    return id ? `https://www.tiktok.com/embed/v2/${id}` : null;
  }
  if (host === "x.com" || host === "twitter.com") {
    const id = path.match(/\/status(?:es)?\/(\d+)/)?.[1];
    return id ? `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true` : null;
  }
  if (host === "facebook.com" || host === "fb.watch") {
    if (host === "fb.watch" || /\/(videos|reel|watch)\b/.test(path))
      return `https://www.facebook.com/plugins/video.php?href=${enc(url.toString())}`;
    if (/\/(posts|photos|permalink)\b|story_fbid/.test(url.toString()))
      return `https://www.facebook.com/plugins/post.php?href=${enc(url.toString())}`;
    return null;
  }
  if (host === "linkedin.com") {
    const id = path.match(/activity-(\d{10,})/)?.[1] ?? path.match(/urn:li:activity:(\d+)/)?.[1];
    return id ? `https://www.linkedin.com/embed/feed/update/urn:li:activity:${id}` : null;
  }
  if (host === "reddit.com" || host === "old.reddit.com") {
    return /^\/r\/\w+\/comments\/\w+/.test(path) ? `https://embed.reddit.com${path}` : null;
  }
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host)) {
    const id = path.match(/^\/pin\/(\d+)/)?.[1];
    return id ? `https://assets.pinterest.com/ext/embed.html?id=${id}` : null;
  }
  if (host === "docs.google.com") {
    const match = path.match(/^\/(document|presentation|spreadsheets|drawings)\/d\/([\w-]+)/);
    if (match) return `https://docs.google.com/${match[1]}/d/${match[2]}/preview`;
    const form = path.match(/^\/forms\/d\/e\/([\w-]+)/)?.[1];
    return form ? `https://docs.google.com/forms/d/e/${form}/viewform?embedded=true` : null;
  }
  if (host === "drive.google.com") {
    const id = path.match(/^\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get("id");
    return id ? `https://drive.google.com/file/d/${id}/preview` : null;
  }
  if (host === "giphy.com") {
    const id = path.match(/^\/(?:gifs|stickers|clips)\/(?:[\w-]*-)?(\w+)$/)?.[1];
    return id ? `https://giphy.com/embed/${id}` : null;
  }
  if (host === "loom.com") {
    const id = path.match(/^\/share\/(\w+)/)?.[1];
    return id ? `https://www.loom.com/embed/${id}` : null;
  }
  if (host === "codepen.io") {
    const match = path.match(/^\/([\w-]+)\/pen\/(\w+)/);
    return match ? `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result` : null;
  }
  if (host === "figma.com" && /^\/(file|design|proto|board)\//.test(path))
    return `https://www.figma.com/embed?embed_host=share&url=${enc(url.toString())}`;
  return null;
}

export interface Preview {
  /** The link the gift points to (opened by the "Open site" button). */
  url: string;
  host: string;
  /** A provider's player page, which always loads in a frame. */
  player: string | null;
}

export function previewOf(raw: string): Preview | null {
  const normalized = normalizeGiftUrl(raw);
  if (!normalized.ok) return null;
  const url = parse(normalized.url);
  if (!url) return null;
  return {
    url: normalized.url,
    host: url.hostname.replace(/^www\./, ""),
    player: embedUrl(url),
  };
}

type Lookup = { state: "loading" } | { state: "done"; data: LinkPreview | null };

/** Asks the API how the page can be shown (see santa-api's link-preview service). */
function useLinkPreview(giftId: string, skip: boolean): Lookup {
  const [result, setResult] = useState<{ id: string; data: LinkPreview | null } | null>(null);
  useEffect(() => {
    if (skip) return;
    let live = true;
    api<LinkPreview>(`/api/admin/reveal/gifts/${giftId}/preview`)
      .then((data) => {
        if (live) setResult({ id: giftId, data });
      })
      .catch(() => {
        if (live) setResult({ id: giftId, data: null });
      });
    return () => {
      live = false;
    };
  }, [giftId, skip]);
  if (skip) return { state: "done", data: null };
  return result?.id === giftId ? { state: "done", data: result.data } : { state: "loading" };
}

/**
 * A small browser window showing the gift without leaving the village. The title bar opens the
 * real site in a new tab. Players (YouTube, Spotify, Instagram…) load straight away. Other sites
 * are checked by the server first. A page with a preview picture opens as a rich card (its own
 * picture, title and description); one that allows frames can switch to the live page. Pages
 * without a picture open live when they allow it.
 */
export function GiftPreview({
  url,
  giftId,
  className = "",
}: {
  url: string;
  giftId: string;
  className?: string;
}) {
  const preview = previewOf(url);
  const lookup = useLinkPreview(giftId, !preview || preview.player !== null);
  const [loaded, setLoaded] = useState<string | null>(null);
  // null = automatic: the card when the page has a picture (it always looks good), else live.
  const [view, setView] = useState<"card" | "live" | null>(null);
  if (!preview) return null;

  const meta = lookup.state === "done" ? lookup.data : null;
  const hasCard = Boolean(meta && (meta.title || meta.image));
  // The live page is on offer for players, for pages that allow frames, and (on request) for
  // pages the server couldn't check. Never for pages that refuse frames: they'd only be blank.
  const unsure = meta?.frameable == null;
  const canLive =
    preview.player !== null ||
    (lookup.state === "done" &&
      (meta?.frameable === true || (unsure && preview.url.startsWith("https:"))));
  const auto = preview.player || (meta?.frameable === true && !meta.image) ? "live" : "card";
  const mode = canLive ? (view ?? auto) : "card";
  const frame = preview.player ?? preview.url;
  const ready = loaded === frame;

  return (
    <div className={`santa-browser flex min-h-0 flex-col overflow-hidden ${className}`}>
      <div className="santa-browser-bar flex shrink-0 items-center gap-2 px-3 py-2">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-[#fff] px-3 py-1 text-xs text-(--santa-muted)">
          {meta?.icon ? (
            // eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API
            <img src={meta.icon} alt="" className="size-3.5 shrink-0 rounded-sm object-contain" />
          ) : (
            <span aria-hidden="true">🔒</span>
          )}
          <span className="truncate">{preview.host}</span>
        </span>
        {canLive && !preview.player && (
          <button
            type="button"
            onClick={() => setView(mode === "card" ? "live" : "card")}
            className="shrink-0 rounded-full bg-[#fff] px-3 py-1 text-xs font-bold text-(--santa-berry) hover:bg-(--santa-cream)"
          >
            {mode === "live" ? "Card view" : unsure ? "Try live page" : "Live page"}
          </button>
        )}
        <a
          href={preview.url}
          target="_blank"
          rel="noopener noreferrer"
          title="Open the full site in a new tab"
          className="shrink-0 rounded-full bg-(--santa-red) px-3 py-1 text-xs font-bold text-[#fff] hover:bg-(--santa-berry)"
        >
          Open site ↗
        </a>
      </div>
      <div className="relative min-h-0 flex-1 bg-[#fff]">
        {lookup.state === "loading" ? (
          <Unwrapping />
        ) : mode === "live" ? (
          <>
            {!ready &&
              (meta && hasCard ? <RichCard meta={meta} preview={preview} /> : <Unwrapping />)}
            <iframe
              key={frame}
              src={frame}
              title={`Preview of ${preview.host}`}
              className={`relative size-full border-0 bg-[#fff] ${ready ? "" : "opacity-0"}`}
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              // Only our origin, never the page path; YouTube refuses to play without it.
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setLoaded(frame)}
            />
            {unsure && !preview.player && (
              <p className="santa-muted pointer-events-none absolute right-2 bottom-1.5 rounded-full bg-[#fff]/90 px-2 py-0.5 text-[10px]">
                Blank? This site blocks previews: use Open site ↗
              </p>
            )}
          </>
        ) : meta && hasCard ? (
          <RichCard meta={meta} preview={preview} />
        ) : (
          <PlainCard preview={preview} icon={meta?.icon ?? null} />
        )}
      </div>
    </div>
  );
}

function Unwrapping() {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center">
      <div className="text-center">
        <p className="santa-sway text-5xl" aria-hidden="true">
          🎁
        </p>
        <p className="santa-muted mt-2 text-sm">Unwrapping the preview…</p>
      </div>
    </div>
  );
}

/** The page's own picture, title and description, like a link preview in a chat app. */
function RichCard({ meta, preview }: { meta: LinkPreview; preview: Preview }) {
  return (
    <a
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group absolute inset-0 flex flex-col overflow-hidden bg-(--santa-cream)"
    >
      {meta.image ? (
        <div className="relative min-h-0 flex-1 overflow-hidden bg-(--santa-night)">
          {/* The same picture, blurred, fills the space around it so any shape looks framed. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API */}
          <img
            src={meta.image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full scale-110 object-cover opacity-60 blur-2xl"
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API */}
          <img
            src={meta.image}
            alt={meta.title ?? ""}
            className="relative size-full object-contain drop-shadow-xl transition-transform duration-500 group-hover:scale-[1.02]"
          />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 place-items-center bg-[radial-gradient(circle_at_50%_40%,#fff8f2,#f3dfd2)]">
          {meta.icon ? (
            // eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API
            <img
              src={meta.icon}
              alt=""
              className="size-24 rounded-3xl bg-[#fff] object-contain p-3 shadow-lg"
            />
          ) : (
            <span className="text-7xl" aria-hidden="true">
              🎁
            </span>
          )}
        </div>
      )}
      <div className="flex shrink-0 items-end gap-4 border-t border-(--santa-berry)/10 bg-[#fff] px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-(--santa-red) uppercase">
            {meta.icon && (
              // eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API
              <img src={meta.icon} alt="" className="size-4 rounded-sm object-contain" />
            )}
            <span className="truncate">{meta.siteName ?? preview.host}</span>
          </p>
          {meta.title && (
            <p className="santa-display mt-1 line-clamp-2 text-xl leading-snug font-semibold text-(--santa-berry)">
              {meta.title}
            </p>
          )}
          {meta.description && (
            <p className="santa-muted mt-1 line-clamp-2 text-sm">{meta.description}</p>
          )}
        </div>
        <span className="santa-btn santa-btn-primary santa-btn-small shrink-0">
          Open the gift ↗
        </span>
      </div>
    </a>
  );
}

/** When the site shares nothing at all: its icon and one big button. */
function PlainCard({ preview, icon }: { preview: Preview; icon: string | null }) {
  return (
    <div className="grid size-full place-items-center p-6 text-center">
      <div>
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- inline data URL from the API
          <img
            src={icon}
            alt=""
            className="mx-auto size-20 rounded-3xl bg-[#fff] object-contain p-3 shadow-lg"
          />
        ) : (
          <p className="text-5xl" aria-hidden="true">
            🎁
          </p>
        )}
        <p className="santa-display mt-3 text-xl font-semibold text-(--santa-berry)">
          A surprise from {preview.host}
        </p>
        <p className="santa-muted mt-1 text-sm">This one opens best in its own tab.</p>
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
  );
}

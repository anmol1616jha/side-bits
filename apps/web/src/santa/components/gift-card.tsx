"use client";

import { useState } from "react";
import { GIFT_TYPE_LABELS, giftLinkType, normalizeGiftUrl } from "@side-bits/santa-shared";
import { giftPhotoPath } from "../lib/api";
import { AuthedPhoto } from "./authed-photo";
import { PhotoViewer } from "./photo-viewer";

function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const TYPE_ICON: Record<string, string> = {
  video: "🎬",
  music: "🎵",
  image: "🖼️",
  document: "📖",
  game: "🎮",
  link: "✨",
};

/** A satin bow for the corner of a gift card. */
export function Bow({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 80 60" width={size} className={className} aria-hidden="true">
      <path d="M40 30 C20 6 2 12 8 26 C12 36 28 34 40 30 Z" fill="#c21f30" />
      <path d="M40 30 C60 6 78 12 72 26 C68 36 52 34 40 30 Z" fill="#c21f30" />
      <path d="M40 30 C26 16 14 18 14 25" stroke="#ff6b74" strokeWidth="2" fill="none" />
      <path d="M40 30 C54 16 66 18 66 25" stroke="#ff6b74" strokeWidth="2" fill="none" />
      <path d="M36 32 L26 58 L33 54 L38 60 Z" fill="#a3162c" />
      <path d="M44 32 L54 58 L47 54 L42 60 Z" fill="#a3162c" />
      <circle cx="40" cy="30" r="7" fill="#e0384a" stroke="#8a1628" strokeWidth="1.5" />
    </svg>
  );
}

interface GiftItem {
  url: string;
  message: string;
  /** A saved gift's id; with `photo`, its picture is loaded from the API. */
  id?: string;
  photo?: boolean;
  /** A picture to show directly (a data: URL before upload), instead of the saved one. */
  photoSrc?: string | null;
}

function photoOf(item: GiftItem): string | null {
  if (item.photoSrc) return item.photoSrc;
  return item.photo && item.id ? giftPhotoPath(item.id) : null;
}

/**
 * Gifts as the recipient will see them: a festive card with the note(s), who they're from, and the
 * links (opened safely in a new tab). One card holds everything one person sent; used for previews
 * in the Gift Studio, on the reveal stage and under the tree.
 */
export function GiftCard({
  url = "",
  message = "",
  photoSrc = null,
  placeholder,
  items,
  kind,
  from = "Your Secret Santa",
  toName,
  compact = false,
  listClassName = "max-h-[46vh]",
  onOpen,
  active,
}: {
  url?: string;
  message?: string;
  /** A photo gift's picture, for a single-gift card (the Gift Studio preview). */
  photoSrc?: string | null;
  /** Shown in place of the gift while there's nothing in it yet (the Gift Studio preview). */
  placeholder?: string;
  /** Several gifts from the same sender, shown on one card. */
  items?: GiftItem[];
  kind: "main" | "additional";
  from?: string;
  toName?: string;
  compact?: boolean;
  /** Height cap for a card holding several gifts; the list scrolls past it. */
  listClassName?: string;
  /** Show a gift somewhere on the page (the stage's preview) instead of opening a new tab. */
  onOpen?: (index: number) => void;
  /** The gift currently shown by `onOpen`. */
  active?: number;
}) {
  const list = items ?? [{ url, message, photoSrc }];
  const main = kind === "main";
  return (
    <article className="santa-giftcard relative rounded-[1.4rem] text-(--santa-ink)">
      {/* Ribbon down the left edge, a bow on the corner. */}
      <div
        className={`absolute inset-y-0 left-7 w-4 ${main ? "bg-(--santa-red)" : "bg-[#1f6b45]"}`}
        aria-hidden="true"
      />
      <Bow size={78} className="absolute -top-7 left-[-0.35rem] z-10 drop-shadow-md" />
      <div className={`relative pr-6 pl-16 ${compact ? "py-4" : "py-5"}`}>
        <div className="flex items-center justify-between gap-3">
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-extrabold tracking-[0.16em] uppercase ${
              main ? "bg-(--santa-red) text-[#fff]" : "bg-[#1f6b45] text-[#fff]"
            }`}
          >
            {main ? "⭐ Secret Santa" : list.length > 1 ? "🎁 Gifts" : "🎁 A gift"}
            {list.length > 1 && ` · ${list.length}`}
          </span>
          {toName && (
            <span className="santa-tag text-sm font-bold text-(--santa-berry)">To {toName}</span>
          )}
        </div>
        <div className={list.length > 1 ? `mt-1 overflow-auto pr-1 ${listClassName}` : ""}>
          {list.map((item, i) => (
            <GiftBody
              key={i}
              item={item}
              placeholder={placeholder}
              compact={compact || list.length > 1}
              divider={i > 0}
              onOpen={onOpen && (() => onOpen(i))}
              active={onOpen !== undefined && active === i}
            />
          ))}
        </div>
        <p className="santa-display mt-2 text-right text-lg font-semibold text-(--santa-red) italic">
          — {from}
        </p>
      </div>
    </article>
  );
}

function GiftBody({
  item,
  placeholder,
  compact,
  divider,
  onOpen,
  active = false,
}: {
  item: GiftItem;
  placeholder?: string;
  compact: boolean;
  divider: boolean;
  onOpen?: () => void;
  active?: boolean;
}) {
  const normalized = item.url.trim() ? normalizeGiftUrl(item.url) : null;
  const safeUrl = normalized?.ok ? normalized.url : null;
  const type = safeUrl ? giftLinkType(safeUrl) : "link";
  const photo = photoOf(item);
  return (
    <div className={divider ? "mt-3 border-t border-dashed border-(--santa-berry)/20 pt-3" : ""}>
      <p
        className={`santa-display relative leading-snug whitespace-pre-line italic [overflow-wrap:anywhere] ${
          compact ? "mt-3 text-lg" : "mt-4 min-h-16 text-xl"
        }`}
      >
        <span
          className="absolute -top-3 -left-5 text-4xl leading-none text-(--santa-gold-deep) not-italic"
          aria-hidden="true"
        >
          “
        </span>
        {item.message.trim() || (
          <span className="santa-muted text-base not-italic">Your note will appear here…</span>
        )}
      </p>
      {photo ? (
        <GiftPhoto src={photo} compact={compact} onOpen={onOpen} active={active} />
      ) : safeUrl || placeholder !== undefined ? (
        <div
          className={`mt-3 flex items-center gap-3 rounded-2xl border bg-[#fff] px-3 py-2 shadow-sm ${
            active
              ? "border-(--santa-gold-deep) ring-2 ring-(--santa-gold)"
              : "border-(--santa-berry)/10"
          }`}
        >
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--santa-cream) text-xl"
            aria-hidden="true"
          >
            {TYPE_ICON[type]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-wider text-(--santa-berry) uppercase">
              {GIFT_TYPE_LABELS[type]}
            </p>
            <p className="santa-muted truncate text-sm">{safeUrl ? host(safeUrl) : placeholder}</p>
          </div>
          {safeUrl && onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              aria-pressed={active}
              className={`santa-btn santa-btn-small shrink-0 ${active ? "santa-btn-gold" : "santa-btn-primary"}`}
            >
              {active ? "Showing 👀" : "Show 🎁"}
            </button>
          ) : safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="santa-btn santa-btn-primary santa-btn-small shrink-0"
            >
              Open 🎁
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** A photo gift: the picture itself, opening full screen (or on the stage, with `onOpen`). */
function GiftPhoto({
  src,
  compact,
  onOpen,
  active,
}: {
  src: string;
  compact: boolean;
  onOpen?: () => void;
  active: boolean;
}) {
  const [viewing, setViewing] = useState(false);
  return (
    <div
      className={`mt-3 overflow-hidden rounded-2xl border bg-[#fff] shadow-sm ${
        active
          ? "border-(--santa-gold-deep) ring-2 ring-(--santa-gold)"
          : "border-(--santa-berry)/10"
      }`}
    >
      <button
        type="button"
        onClick={onOpen ?? (() => setViewing(true))}
        aria-pressed={onOpen ? active : undefined}
        className="block w-full cursor-zoom-in"
        aria-label={onOpen ? "Show this photo" : "Open the photo full screen"}
      >
        <AuthedPhoto
          photoId={src}
          alt="The gift photo"
          className={`w-full ${compact ? "h-36" : "h-52"}`}
        />
      </button>
      <div className="flex items-center gap-3 px-3 py-2">
        <span className="text-xl" aria-hidden="true">
          🖼️
        </span>
        <p className="min-w-0 flex-1 text-xs font-bold tracking-wider text-(--santa-berry) uppercase">
          A picture for you
        </p>
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            aria-pressed={active}
            className={`santa-btn santa-btn-small shrink-0 ${active ? "santa-btn-gold" : "santa-btn-primary"}`}
          >
            {active ? "Showing 👀" : "Show 🎁"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setViewing(true)}
            className="santa-btn santa-btn-primary santa-btn-small shrink-0"
          >
            View 🎁
          </button>
        )}
      </div>
      {viewing && (
        <PhotoViewer
          photoIds={[src]}
          start={0}
          name="Your gift"
          onClose={() => setViewing(false)}
        />
      )}
    </div>
  );
}

/** The short "wrapping" celebration after saving a gift. Never blocks clicks. */
export function WrapAnimation({ run }: { run: number }) {
  if (!run) return null;
  return (
    <div
      key={run}
      className="santa-fly-off pointer-events-none fixed inset-0 z-50 grid place-items-center"
      aria-hidden="true"
    >
      <svg viewBox="0 0 160 160" width="220">
        <g className="santa-pop">
          <rect x="30" y="70" width="100" height="70" rx="6" fill="#B8323C" />
          <rect x="74" y="70" width="12" height="70" fill="#F4C96B" />
        </g>
        <g className="santa-lid-drop">
          <rect x="24" y="54" width="112" height="22" rx="5" fill="#C93A45" />
          <rect x="74" y="54" width="12" height="22" fill="#F4C96B" />
          <path d="M80 54 q-26 -30 -34 -6 q14 10 34 6 q20 4 34 -6 q-8 -24 -34 6" fill="#F4C96B" />
        </g>
        <g fill="#F4C96B" className="santa-glow">
          <path d="M20 30 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z" />
          <path d="M136 24 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" />
          <path d="M140 100 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" />
        </g>
      </svg>
    </div>
  );
}

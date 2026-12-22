"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type WheelEvent,
} from "react";
import { createPortal } from "react-dom";
import { AuthedPhoto } from "./authed-photo";

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const STEP = 0.5;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Full-screen photo viewer: arrows or ← → to move between photos, + / − / the wheel to zoom, drag
 * to look around a zoomed photo, double-click to zoom in or reset, Esc to close.
 * `sidebar` adds a column beside the photo (the person page uses it for comments).
 */
export function PhotoViewer({
  photoIds,
  start,
  name,
  onClose,
  sidebar,
}: {
  photoIds: string[];
  start: number;
  name: string;
  onClose: () => void;
  sidebar?: (photoId: string) => ReactNode;
}) {
  const [index, setIndex] = useState(start);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const count = photoIds.length;

  const setZoomTo = useCallback((next: number) => {
    const z = clamp(next, MIN_ZOOM, MAX_ZOOM);
    setZoom(z);
    if (z === 1) setPan({ x: 0, y: 0 });
  }, []);
  const go = useCallback(
    (delta: number) => {
      setIndex((i) => (i + delta + count) % count);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    },
    [count],
  );

  useEffect(() => {
    closeButton.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // While typing (in the sidebar), only Esc belongs to the viewer.
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, [contenteditable='true']");
      if (typing && e.key !== "Escape") return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && count > 1) go(1);
      else if (e.key === "ArrowLeft" && count > 1) go(-1);
      else if (e.key === "+" || e.key === "=") setZoomTo(zoom + STEP);
      else if (e.key === "-") setZoomTo(zoom - STEP);
      else if (e.key === "0") setZoomTo(1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, go, count, zoom, setZoomTo]);

  function onWheel(e: WheelEvent) {
    setZoomTo(zoom + (e.deltaY < 0 ? 0.25 : -0.25));
  }
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (zoom === 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    setPan({ x: d.panX + (e.clientX - d.x) / zoom, y: d.panY + (e.clientY - d.y) / zoom });
  }
  function onPointerUp() {
    drag.current = null;
  }

  const root = typeof document !== "undefined" ? document.querySelector(".santa") : null;
  if (!root) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of ${name}`}
      className="fixed inset-0 z-[70] flex flex-col bg-[#14040a]/95 text-(--santa-cream) backdrop-blur-sm"
    >
      <div className="flex items-center gap-3 px-6 py-4">
        <p className="santa-display text-xl font-semibold">
          {name}
          {count > 1 && (
            <span className="ml-2 text-sm font-normal text-(--santa-ice)/70">
              {index + 1} of {count}
            </span>
          )}
        </p>
        <div className="ml-auto flex items-center gap-2" role="group" aria-label="Zoom">
          <button
            type="button"
            className="santa-viewer-btn"
            onClick={() => setZoomTo(zoom - STEP)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            className="santa-viewer-btn w-16 text-sm"
            onClick={() => setZoomTo(1)}
            aria-label="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            className="santa-viewer-btn"
            onClick={() => setZoomTo(zoom + STEP)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            ref={closeButton}
            type="button"
            className="santa-viewer-btn ml-3"
            onClick={onClose}
            aria-label="Close photos"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div
          className={`relative min-h-0 min-w-0 flex-1 overflow-hidden ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={() => setZoomTo(zoom > 1 ? 1 : 2)}
        >
          <div
            className="absolute inset-6 flex items-center justify-center transition-transform duration-150 ease-out select-none"
            style={{ transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)` }}
          >
            <AuthedPhoto
              key={photoIds[index]}
              photoId={photoIds[index]!}
              alt={`Photo ${index + 1} of ${name}`}
              fit="contain"
              className="pointer-events-none max-h-full max-w-full rounded-lg shadow-2xl"
            />
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                className="santa-viewer-btn absolute top-1/2 left-5 size-12 -translate-y-1/2 text-2xl"
                onClick={() => go(-1)}
                aria-label="Previous photo"
              >
                ‹
              </button>
              <button
                type="button"
                className="santa-viewer-btn absolute top-1/2 right-5 size-12 -translate-y-1/2 text-2xl"
                onClick={() => go(1)}
                aria-label="Next photo"
              >
                ›
              </button>
            </>
          )}
        </div>
        {sidebar?.(photoIds[index]!)}
      </div>
      <p className="pb-4 text-center text-xs text-(--santa-ice)/60">
        Scroll or + / − to zoom · drag to move around · double-click to zoom · Esc to close
      </p>
    </div>,
    root,
  );
}

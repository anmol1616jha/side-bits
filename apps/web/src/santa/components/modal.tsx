"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A dialog over the whole page. Portalled to the Santa root so animated (transformed) parents
 * can't trap its fixed position. Esc or the ✕ closes it.
 */
export function Modal({
  label,
  onClose,
  children,
  wide = false,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const root = typeof document !== "undefined" ? document.querySelector(".santa") : null;
  if (!root) return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[65] grid place-items-center bg-[#14040a]/75 p-8 backdrop-blur-sm"
    >
      <div
        className={`santa-pop relative max-h-full w-full overflow-auto rounded-3xl bg-[#3a0a14] p-8 text-(--santa-cream) shadow-2xl ring-1 ring-(--santa-gold)/30 ${wide ? "max-w-5xl" : "max-w-lg"}`}
      >
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="santa-viewer-btn absolute top-4 right-4"
          aria-label="Close"
        >
          ✕
        </button>
        {children}
      </div>
    </div>,
    root,
  );
}

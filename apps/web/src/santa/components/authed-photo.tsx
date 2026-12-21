"use client";

import { useEffect, useState } from "react";
import { fetchPhotoBlob } from "../lib/api";

/** Loads a profile photo with the login header and shows it from a blob: URL. */
export function AuthedPhoto({
  photoId,
  alt,
  className,
  fit = "cover",
}: {
  photoId: string;
  alt: string;
  className?: string;
  /** "contain" shows the whole photo, e.g. full screen. */
  fit?: "cover" | "contain";
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | null = null;
    fetchPhotoBlob(photoId, controller.signal)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [photoId]);

  if (failed) {
    return (
      <div
        className={`grid place-items-center bg-(--santa-ice) text-xs text-(--santa-muted) ${className ?? ""}`}
      >
        Photo unavailable
      </div>
    );
  }
  if (!src)
    return (
      <div className={`animate-pulse bg-(--santa-ice) ${className ?? ""}`} aria-hidden="true" />
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- blob: URL from an authenticated fetch.
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`${fit === "contain" ? "object-contain" : "object-cover"} ${className ?? ""}`}
    />
  );
}

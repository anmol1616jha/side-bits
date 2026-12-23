"use client";

import type { ApiErrorBody } from "@side-bits/santa-shared";

const TOKEN_KEY = "side-bits-santa-token";
/** After this long a request is probably waiting for the free server to wake up. */
const SLOW_AFTER_MS = 3500;
const TIMEOUT_MS = 90_000;

export const API_URL = (process.env.NEXT_PUBLIC_SANTA_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage blocked: the session lasts until the tab closes.
  }
}

type SlowListener = (slow: boolean) => void;
const slowListeners = new Set<SlowListener>();
let pending = 0;
let slowTimer: ReturnType<typeof setTimeout> | undefined;

/** Lets the page show "waking up the server" while Render's free instance starts. */
export function onSlowChange(listener: SlowListener): () => void {
  slowListeners.add(listener);
  return () => slowListeners.delete(listener);
}

function track<T>(promise: Promise<T>): Promise<T> {
  pending += 1;
  if (pending === 1) {
    slowTimer = setTimeout(() => slowListeners.forEach((l) => l(true)), SLOW_AFTER_MS);
  }
  return promise.finally(() => {
    pending -= 1;
    if (pending === 0) {
      clearTimeout(slowTimer);
      slowListeners.forEach((l) => l(false));
    }
  });
}

/** Called on 401 so the session provider can send the person back to the login page. */
let onUnauthorized: (() => void) | undefined;
export function setUnauthorizedHandler(handler: (() => void) | undefined): void {
  onUnauthorized = handler;
}

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_URL) throw new ApiError(0, "The Secret Santa server address isn't configured.");
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(
      0,
      "We couldn't reach the North Pole server. Check your connection and try again.",
    );
  }
  if (response.status === 401 && token && !path.startsWith("/api/auth/login")) {
    setToken(null);
    onUnauthorized?.();
  }
  return response;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  return track(
    (async () => {
      const response = await raw(path, init);
      if (response.status === 204) return undefined as T;
      const body = (await response.json().catch(() => null)) as T | ApiErrorBody | null;
      if (!response.ok) {
        const message =
          body && typeof body === "object" && "error" in body
            ? body.error
            : "Something went wrong. Please try again.";
        throw new ApiError(response.status, message);
      }
      return body as T;
    })(),
  );
}

export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** Where a photo gift's picture is served. Pass it to AuthedPhoto in place of a photo id. */
export const giftPhotoPath = (giftId: string) => `/api/gifts/${giftId}/photo`;

/**
 * Photos need the login header, so they're fetched as blobs rather than plain <img src>.
 * Takes a profile photo id, or an API path such as giftPhotoPath(...).
 */
export async function fetchPhotoBlob(photoId: string, signal?: AbortSignal): Promise<Blob> {
  const path = photoId.startsWith("/api/") ? photoId : `/api/photos/${photoId}`;
  const response = await raw(path, { signal });
  if (!response.ok) throw new ApiError(response.status, "Photo unavailable");
  return response.blob();
}

/** Starts waking the server as soon as someone lands on the site. */
export function warmUp(): void {
  if (!API_URL) return;
  fetch(`${API_URL}/api/health`).catch(() => undefined);
}

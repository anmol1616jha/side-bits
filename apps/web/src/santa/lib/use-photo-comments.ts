"use client";

import { useCallback, useEffect, useState } from "react";
import type { PersonComments, PhotoComment } from "@side-bits/santa-shared";
import { ApiError, api, send } from "./api";

export interface PhotoCommentsState {
  data: PersonComments | null;
  /** Couldn't load at all (the profile still works without comments). */
  loadError: string | null;
  add: (photoId: string, text: string) => Promise<void>;
  edit: (comment: PhotoComment, text: string) => Promise<void>;
  /** The author deletes their own comment, or HR removes anyone's. */
  remove: (comment: PhotoComment) => Promise<void>;
}

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/** Every comment on one person's photos. Actions throw an Error with a readable message. */
export function usePhotoComments(personId: string): PhotoCommentsState {
  const [data, setData] = useState<PersonComments | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<PersonComments>(`/api/participants/${personId}/comments`)
        .then((next) => {
          setData(next);
          setLoadError(null);
        })
        .catch((err) => setLoadError(message(err, "Couldn't load the comments."))),
    [personId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const update = (photoId: string, change: (list: PhotoComment[]) => PhotoComment[]) =>
    setData((current) =>
      current
        ? {
            ...current,
            byPhoto: { ...current.byPhoto, [photoId]: change(current.byPhoto[photoId] ?? []) },
          }
        : current,
    );

  /** Runs an action; on failure reloads (the comment may be gone, or comments may have closed). */
  async function run(action: () => Promise<void>, fallback: string) {
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) void load();
      throw new Error(message(err, fallback));
    }
  }

  return {
    data,
    loadError,
    add: (photoId, text) =>
      run(async () => {
        const created = await api<PhotoComment>(
          `/api/photos/${photoId}/comments`,
          send("POST", { text }),
        );
        update(photoId, (list) => [...list, created]);
      }, "Couldn't post your comment."),
    edit: (comment, text) =>
      run(async () => {
        const saved = await api<PhotoComment>(
          `/api/comments/${comment.id}`,
          send("PATCH", { text }),
        );
        update(comment.photoId, (list) => list.map((c) => (c.id === saved.id ? saved : c)));
      }, "Couldn't save your changes."),
    remove: (comment) =>
      run(async () => {
        const path = comment.mine
          ? `/api/comments/${comment.id}`
          : `/api/admin/comments/${comment.id}`;
        await api<void>(path, send("DELETE"));
        update(comment.photoId, (list) => list.filter((c) => c.id !== comment.id));
      }, "Couldn't remove that comment."),
  };
}

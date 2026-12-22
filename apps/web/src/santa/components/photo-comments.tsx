"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { COMMENT_MAX_LENGTH, type PhotoComment } from "@side-bits/santa-shared";
import type { PhotoCommentsState } from "../lib/use-photo-comments";
import { Avatar } from "./avatar";

const when = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** The comments column beside a photo in the full-screen viewer. */
export function PhotoComments({ photoId, state }: { photoId: string; state: PhotoCommentsState }) {
  const { data, loadError } = state;
  const comments = data?.byPhoto[photoId] ?? [];
  const list = useRef<HTMLOListElement>(null);
  const count = useRef(comments.length);

  // Keep the newest comment in view when one is added.
  useEffect(() => {
    if (comments.length > count.current) {
      list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
    }
    count.current = comments.length;
  }, [comments.length]);

  return (
    <aside
      aria-label="Comments"
      className="flex min-h-0 w-[24rem] shrink-0 flex-col border-l border-(--santa-gold)/25 bg-[#fff8ea]/[0.04]"
    >
      <h2 className="santa-display px-5 pt-4 pb-2 text-lg font-semibold">
        Comments
        {comments.length > 0 && (
          <span className="ml-2 text-sm font-normal text-(--santa-ice)/70">{comments.length}</span>
        )}
      </h2>

      {loadError ? (
        <p role="alert" className="px-5 text-sm text-(--santa-ice)/80">
          {loadError}
        </p>
      ) : !data ? (
        <p role="status" className="px-5 text-sm text-(--santa-ice)/70">
          Loading comments…
        </p>
      ) : (
        <>
          <ol ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 pb-3">
            {comments.length === 0 && (
              <li className="text-sm text-(--santa-ice)/60">
                {data.canComment ? "No comments yet. Say something nice!" : "No comments yet."}
              </li>
            )}
            {comments.map((c) => (
              <CommentItem key={c.id} comment={c} state={state} />
            ))}
          </ol>
          {data.canComment ? (
            <Composer key={photoId} onSubmit={(text) => state.add(photoId, text)} />
          ) : (
            !data.open && (
              <p className="border-t border-(--santa-gold)/20 px-5 py-3 text-xs text-(--santa-ice)/60">
                Comments are closed. They stay here as a memory.
              </p>
            )
          )}
        </>
      )}
    </aside>
  );
}

function CommentItem({ comment, state }: { comment: PhotoComment; state: PhotoCommentsState }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canChange = comment.mine && state.data?.canComment;
  const canRemove = canChange || state.data?.canModerate;

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await state.remove(comment);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <li className="rounded-xl bg-[#fff8ea]/[0.07] p-3">
      <div className="flex items-center gap-2">
        <Avatar id={comment.author.avatarId} size={28} />
        <span className="min-w-0 truncate text-sm font-bold">
          {comment.author.displayName || "Mystery elf"}
        </span>
        <span className="ml-auto shrink-0 text-[11px] text-(--santa-ice)/55">
          {when.format(new Date(comment.createdAt))}
          {comment.editedAt && " · edited"}
        </span>
      </div>

      {editing ? (
        <Composer
          initial={comment.text}
          submitLabel="Save"
          onCancel={() => setEditing(false)}
          onSubmit={async (text) => {
            await state.edit(comment, text);
            setEditing(false);
          }}
        />
      ) : (
        <p className="mt-1.5 text-sm break-words whitespace-pre-line">{comment.text}</p>
      )}

      {!editing && canRemove && (
        <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
          {confirming ? (
            <>
              <span className="text-(--santa-ice)/80">
                {comment.mine ? "Delete your comment?" : "Remove this comment?"}
              </span>
              <button
                type="button"
                className="text-(--santa-gold) hover:underline disabled:opacity-50"
                onClick={remove}
                disabled={busy}
              >
                {busy ? "Removing…" : "Yes, remove"}
              </button>
              <button
                type="button"
                className="text-(--santa-ice)/70 hover:underline"
                onClick={() => setConfirming(false)}
                disabled={busy}
              >
                Keep it
              </button>
            </>
          ) : (
            <>
              {canChange && (
                <button
                  type="button"
                  className="text-(--santa-ice)/80 hover:underline"
                  onClick={() => setEditing(true)}
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                className="text-(--santa-ice)/80 hover:underline"
                onClick={() => setConfirming(true)}
              >
                {comment.mine ? "Delete" : "Remove (HR)"}
              </button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-(--santa-gold)">
          {error}
        </p>
      )}
    </li>
  );
}

/** Text box for a new comment or an edit. Enter posts, Shift+Enter adds a line. */
function Composer({
  initial = "",
  submitLabel = "Post",
  onSubmit,
  onCancel,
}: {
  initial?: string;
  submitLabel?: string;
  onSubmit: (text: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editing = Boolean(onCancel);
  const trimmed = text.trim();
  const tooLong = trimmed.length > COMMENT_MAX_LENGTH;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!trimmed || tooLong || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      if (!editing) setText("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submit();
    } else if (e.key === "Escape" && onCancel) {
      // Cancel the edit without closing the photo viewer.
      e.stopPropagation();
      onCancel();
    }
  }

  return (
    <form
      onSubmit={submit}
      className={editing ? "mt-2" : "border-t border-(--santa-gold)/20 px-5 py-3"}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        autoFocus={editing}
        rows={editing ? 3 : 2}
        maxLength={COMMENT_MAX_LENGTH + 50}
        placeholder="Write a comment…"
        aria-label={editing ? "Edit your comment" : "Write a comment"}
        className="santa-field resize-none text-sm"
      />
      <div className="mt-2 flex items-center gap-3">
        <span
          className={`text-xs ${tooLong ? "font-bold text-(--santa-gold)" : "text-(--santa-ice)/55"}`}
        >
          {trimmed.length}/{COMMENT_MAX_LENGTH}
        </span>
        {error && (
          <span role="alert" className="min-w-0 flex-1 truncate text-xs text-(--santa-gold)">
            {error}
          </span>
        )}
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <button
              type="button"
              className="santa-btn santa-btn-ghost santa-btn-small"
              onClick={onCancel}
              disabled={busy}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="santa-btn santa-btn-gold santa-btn-small"
            disabled={!trimmed || tooLong || busy}
          >
            {busy ? "…" : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

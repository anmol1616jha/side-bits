"use client";

import { useCallback, useEffect, useState } from "react";
import {
  formatEventTime,
  type AssignmentSummary,
  type GiftReviewItem,
  type SantaStatusRow,
} from "@side-bits/santa-shared";
import { AuthedPhoto } from "../components/authed-photo";
import { PhotoViewer } from "../components/photo-viewer";
import { ApiError, api, giftPhotoPath, send } from "../lib/api";

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/**
 * HR's assignment and gift tools. By design nothing here shows who is gifting whom: Santa progress
 * is listed by Santa, and gift contents are listed without names.
 */
export function DrawAndGifts({ timeZone, inExchange }: { timeZone: string; inExchange: number }) {
  const [summary, setSummary] = useState<AssignmentSummary | null>(null);
  const [santas, setSantas] = useState<SantaStatusRow[] | null>(null);
  const [review, setReview] = useState<GiftReviewItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      Promise.all([
        api<AssignmentSummary>("/api/admin/assignments"),
        api<SantaStatusRow[]>("/api/admin/santas"),
        api<GiftReviewItem[]>("/api/admin/gifts/review"),
      ]).then(
        ([a, s, r]) => {
          setSummary(a);
          setSantas(s);
          setReview(r);
        },
        (err: unknown) => setError(message(err, "Couldn't load gift progress.")),
      ),
    [],
  );
  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  if (error)
    return (
      <p role="alert" className="santa-card p-5 font-semibold">
        {error}
      </p>
    );
  if (!summary || !santas || !review)
    return (
      <p role="status" className="text-(--santa-ice)">
        Loading…
      </p>
    );

  return (
    <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6">
      <div className="space-y-6">
        <DrawPanel
          summary={summary}
          timeZone={timeZone}
          inExchange={inExchange}
          onChanged={reload}
        />
        {summary.generated && <SantaTable rows={santas} />}
        <ArchivePanel />
      </div>
      <ReviewPanel items={review} onChanged={reload} />
    </div>
  );
}

function DrawPanel({
  summary,
  timeZone,
  inExchange,
  onChanged,
}: {
  summary: AssignmentSummary;
  timeZone: string;
  inExchange: number;
  onChanged: () => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<"draw" | "undo" | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(kind: "draw" | "undo") {
    setBusy(true);
    setStatus(null);
    try {
      if (kind === "draw") {
        const res = await api<{ pairs: number }>(
          "/api/admin/assignments/generate",
          send("POST", { confirm: true }),
        );
        setStatus({
          ok: true,
          text: `Names drawn for ${res.pairs} people and checked: nobody has themselves.`,
        });
      } else {
        await api("/api/admin/assignments", send("DELETE", { confirm: true }));
        setStatus({ ok: true, text: "The draw was undone. You can draw again." });
      }
      await onChanged();
    } catch (err) {
      setStatus({ ok: false, text: message(err, "That didn't work.") });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <section className="santa-card p-6">
      <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Draw names</h2>
      {summary.generated ? (
        <>
          <p className="mt-1">
            ✅ Drawn {summary.generatedAt ? formatEventTime(summary.generatedAt, timeZone) : ""} for{" "}
            <strong>{summary.pairs}</strong> people, in one loop, verified. Nobody (including you)
            sees the pairs.
          </p>
          {summary.unassigned.length > 0 && (
            <p className="mt-3 rounded-xl bg-(--santa-gold)/40 p-3 text-sm">
              <strong>Not in the draw:</strong>{" "}
              {summary.unassigned.map((u) => u.displayName || u.email).join(", ")}. They were added
              afterwards. You can undo the draw only until someone opens an envelope or sends a
              gift.
            </p>
          )}
          <div className="mt-4">
            {confirm === "undo" ? (
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold">Undo the draw?</span>
                <button
                  type="button"
                  className="santa-btn santa-btn-primary santa-btn-small"
                  disabled={busy}
                  onClick={() => void run("undo")}
                >
                  Yes, undo
                </button>
                <button
                  type="button"
                  className="text-sm underline"
                  onClick={() => setConfirm(null)}
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="santa-btn santa-btn-quiet santa-btn-small"
                onClick={() => setConfirm("undo")}
              >
                Undo draw (only before anyone uses it)
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="santa-muted mt-1 text-sm">
            Draws once for the <strong>{inExchange}</strong> active people in the exchange. Add
            everyone first: people added later won&apos;t be in it. Envelopes open at the assignment
            time in Event settings.
          </p>
          <div className="mt-4">
            {confirm === "draw" ? (
              <span className="flex items-center gap-2">
                <span className="text-sm font-semibold">
                  Draw names for {inExchange} people now?
                </span>
                <button
                  type="button"
                  className="santa-btn santa-btn-primary santa-btn-small"
                  disabled={busy}
                  onClick={() => void run("draw")}
                >
                  {busy ? "Drawing…" : "Yes, draw"}
                </button>
                <button
                  type="button"
                  className="text-sm underline"
                  onClick={() => setConfirm(null)}
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="santa-btn santa-btn-primary"
                disabled={inExchange < 3}
                onClick={() => setConfirm("draw")}
              >
                🎩 Draw names
              </button>
            )}
          </div>
        </>
      )}
      {status && (
        <p
          role={status.ok ? "status" : "alert"}
          className={`mt-3 text-sm font-semibold ${status.ok ? "text-(--santa-berry)" : "text-(--santa-red)"}`}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}

function SantaTable({ rows }: { rows: SantaStatusRow[] }) {
  const [onlyMissing, setOnlyMissing] = useState(false);
  const done = rows.filter((r) => r.mainGiftWrapped).length;
  const opened = rows.filter((r) => r.opened).length;
  const shown = onlyMissing ? rows.filter((r) => !r.mainGiftWrapped) : rows;
  return (
    <section className="santa-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Santa progress</h2>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-4 accent-(--santa-red)"
            checked={onlyMissing}
            onChange={(e) => setOnlyMissing(e.target.checked)}
          />
          Only who still needs reminding
        </label>
      </div>
      <p className="santa-muted text-sm">
        {opened}/{rows.length} envelopes opened ·{" "}
        <strong>
          {done}/{rows.length}
        </strong>{" "}
        main gifts wrapped
      </p>
      <div className="mt-3 max-h-[38vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-(--santa-cream)">
            <tr className="santa-muted">
              <th className="py-1">Santa</th>
              <th>Envelope</th>
              <th>Main gift</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.santaId} className="border-t border-[#000]/5">
                <td className="py-1.5">
                  <p className="font-semibold">{r.displayName || "—"}</p>
                  <p className="santa-muted text-xs">{r.email}</p>
                </td>
                <td className="text-xs">
                  {r.opened ? "Opened" : <span className="text-(--santa-red)">Not opened</span>}
                </td>
                <td className="text-xs">
                  {r.mainGiftWrapped ? (
                    <span className="font-semibold text-(--santa-berry)">✓ Wrapped</span>
                  ) : (
                    <span className="font-semibold text-(--santa-red)">Not yet</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ReviewPanel({
  items,
  onChanged,
}: {
  items: GiftReviewItem[];
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function removePhoto(item: GiftReviewItem) {
    setBusy(item.id);
    setError(null);
    try {
      await api(`/api/admin/gifts/${item.id}/photo`, send("DELETE", {}));
      await onChanged();
    } catch (err) {
      setError(message(err, "Couldn't remove that photo."));
    } finally {
      setBusy(null);
      setRemoving(null);
    }
  }

  async function toggleFlag(item: GiftReviewItem) {
    setBusy(item.id);
    try {
      await api(
        `/api/admin/gifts/${item.id}/flag`,
        send(item.flagNote ? "DELETE" : "POST", item.flagNote ? undefined : {}),
      );
      await onChanged();
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="santa-card flex max-h-[75vh] flex-col p-6">
      <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">Check gift links</h2>
      <p className="santa-muted text-sm">
        Every gift, without names, so you can check links open. If one doesn&apos;t, flag it: only
        its sender sees a note asking them to fix it. A photo that isn&apos;t right for the office
        can be removed; its sender is asked for a different one.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-(--santa-red)">
          {error}
        </p>
      )}
      {viewing && (
        <PhotoViewer
          photoIds={[viewing]}
          start={0}
          name="A gift photo"
          onClose={() => setViewing(null)}
        />
      )}
      {items.length === 0 ? (
        <p className="santa-muted mt-4">No gifts yet.</p>
      ) : (
        <ul className="mt-3 space-y-2 overflow-auto pr-1">
          {items.map((g) => (
            <li
              key={g.id}
              className={`rounded-xl p-3 text-sm ${g.flagNote ? "bg-(--santa-gold)/40" : "bg-(--santa-ice)"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${g.kind === "main" ? "bg-(--santa-red) text-[#fff]" : "bg-(--santa-evergreen) text-[#fff]"}`}
                >
                  {g.kind === "main" ? "Main" : "Extra"}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-3 whitespace-pre-line [overflow-wrap:anywhere]">
                {g.message}
              </p>
              {g.photo ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    className="size-16 shrink-0 cursor-zoom-in overflow-hidden rounded-lg bg-[#fff]"
                    onClick={() => setViewing(giftPhotoPath(g.id))}
                    aria-label="View this gift photo"
                  >
                    <AuthedPhoto photoId={giftPhotoPath(g.id)} alt="" className="size-full" />
                  </button>
                  {removing === g.id ? (
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        className="santa-btn santa-btn-primary santa-btn-small"
                        disabled={busy === g.id}
                        onClick={() => void removePhoto(g)}
                      >
                        Yes, remove
                      </button>
                      <button
                        type="button"
                        className="santa-btn santa-btn-quiet santa-btn-small"
                        onClick={() => setRemoving(null)}
                      >
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="santa-btn santa-btn-quiet santa-btn-small shrink-0"
                      onClick={() => setRemoving(g.id)}
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              ) : !g.url ? (
                <p className="santa-muted mt-2 text-xs">
                  Photo removed. Waiting for its sender to add a new one.
                </p>
              ) : (
                <div className="mt-2 flex items-start justify-between gap-3">
                  <a
                    href={g.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 font-semibold [overflow-wrap:anywhere] text-(--santa-berry) underline"
                  >
                    {g.url}
                  </a>
                  <button
                    type="button"
                    className="santa-btn santa-btn-quiet santa-btn-small shrink-0"
                    disabled={busy === g.id}
                    onClick={() => void toggleFlag(g)}
                  >
                    {g.flagNote ? "Clear flag" : "Link broken"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Downloads everything, with names, once the public reveal has happened. */
function ArchivePanel() {
  const [status, setStatus] = useState<string | null>(null);
  async function download() {
    setStatus(null);
    try {
      const data = await api<unknown>("/api/admin/export");
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "secret-santa-archive.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatus(message(err, "Couldn't export the archive."));
    }
  }
  return (
    <section className="santa-card flex items-center justify-between gap-4 p-5">
      <div>
        <h2 className="santa-display text-lg font-semibold text-(--santa-berry)">Event archive</h2>
        <p className="santa-muted text-sm">
          Everyone, every pair and every gift, with names. Available after the public reveal.
        </p>
        {status && (
          <p role="alert" className="mt-1 text-sm font-semibold text-(--santa-red)">
            {status}
          </p>
        )}
      </div>
      <button
        type="button"
        className="santa-btn santa-btn-quiet santa-btn-small shrink-0"
        onClick={() => void download()}
      >
        Download JSON
      </button>
    </section>
  );
}

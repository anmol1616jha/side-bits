"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import type { CarnivalBoard, CarnivalGame } from "@side-bits/santa-shared";
import { Avatar } from "../components/avatar";
import { ApiError, api, send } from "../lib/api";

const MEDALS = ["#F4C96B", "#D9DEE4", "#D79A62"];

/** One game's scores, highest first. HR can take a score off the board. */
export function Leaderboard({
  game,
  board,
  meId,
  admin,
  onChanged,
}: {
  game: CarnivalGame;
  board: CarnivalBoard | undefined;
  meId: string;
  admin: boolean;
  onChanged: () => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (participantId: string) => {
    setError(null);
    try {
      await api(`/api/admin/carnival/${game}/${participantId}`, send("DELETE"));
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't remove that score.");
    } finally {
      setConfirming(null);
    }
  };

  if (!board) {
    return (
      <p role="status" className="p-4 text-(--santa-ice)/80">
        Fetching the scoreboard…
      </p>
    );
  }
  if (board.entries.length === 0) {
    return (
      <div className="grid h-full place-items-center p-6 text-center text-(--santa-ice)/85">
        <div>
          <Trophy aria-hidden className="mx-auto mb-2 text-(--santa-gold)" size={32} />
          <p className="font-semibold">No scores yet.</p>
          <p className="text-sm">Play a round and take the top spot!</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="mx-3 mt-2 rounded-xl bg-(--santa-red) px-3 py-2 text-sm">
          {error}
        </p>
      )}
      <ol className="space-y-1 p-3" aria-label="Scores, highest first">
        {board.entries.map((entry) => {
          const mine = entry.participantId === meId;
          const medal = MEDALS[entry.rank - 1];
          return (
            <li
              key={entry.participantId}
              className={`flex items-center gap-3 rounded-xl px-2 py-1.5 ${
                mine ? "bg-(--santa-gold) text-(--santa-night)" : "hover:bg-[#fff]/5"
              }`}
            >
              <span
                className="grid size-7 shrink-0 place-items-center rounded-full text-sm font-extrabold"
                style={
                  medal
                    ? { background: medal, color: "var(--santa-night)" }
                    : { color: mine ? "var(--santa-night)" : "var(--santa-ice)" }
                }
              >
                {entry.rank}
              </span>
              <Avatar id={entry.avatarId} size={30} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {entry.displayName}
                {mine && <span className="ml-1 text-xs font-bold opacity-70">(you)</span>}
              </span>
              <span className="font-extrabold tabular-nums">{entry.score.toLocaleString()}</span>
              {admin &&
                (confirming === entry.participantId ? (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => void remove(entry.participantId)}
                      className="rounded-lg bg-(--santa-red) px-2 py-0.5 text-xs font-bold text-white"
                    >
                      Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirming(null)}
                      className="rounded-lg px-2 py-0.5 text-xs font-bold underline"
                    >
                      Keep
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(entry.participantId)}
                    aria-label={`Remove ${entry.displayName}'s score`}
                    className="rounded-lg px-2 py-0.5 text-xs font-semibold opacity-60 hover:opacity-100"
                  >
                    ✕
                  </button>
                ))}
            </li>
          );
        })}
      </ol>
    </>
  );
}

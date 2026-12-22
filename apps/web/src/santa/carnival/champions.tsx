"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { CARNIVAL_GAMES, CARNIVAL_GAME_INFO, type CarnivalBoards } from "@side-bits/santa-shared";
import { Avatar } from "../components/avatar";
import { api } from "../lib/api";

/** The carnival winners, for Memory Lane. Shows nothing if there are none (or the fetch fails). */
export function CarnivalChampions() {
  const [data, setData] = useState<CarnivalBoards | null>(null);

  useEffect(() => {
    api<CarnivalBoards>("/api/carnival").then(setData, () => undefined);
  }, []);

  const winners = CARNIVAL_GAMES.flatMap((game) => {
    const top = data?.boards[game]?.entries[0];
    return top ? [{ game, top }] : [];
  });
  if (winners.length === 0) return null;

  return (
    <Link
      href="/santa/carnival"
      className="santa-card-dark flex max-w-[44rem] flex-wrap items-center justify-end gap-x-4 gap-y-1.5 px-4 py-2 text-sm hover:bg-[#fff]/10"
      title="See the final carnival standings"
    >
      <Trophy aria-hidden size={20} className="text-(--santa-gold)" />
      {winners.map(({ game, top }) => (
        <span key={game} className="flex items-center gap-2">
          <Avatar id={top.avatarId} size={24} />
          <span className="leading-tight">
            <span className="block text-[11px] font-semibold text-(--santa-ice)/70">
              {CARNIVAL_GAME_INFO[game].title} champion
            </span>
            <span className="font-bold text-(--santa-cream)">{top.displayName}</span>
          </span>
        </span>
      ))}
    </Link>
  );
}

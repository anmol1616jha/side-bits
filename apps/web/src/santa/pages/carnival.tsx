"use client";

import { useCallback, useState } from "react";
import {
  Footprints,
  Gift,
  Layers,
  Snowflake,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import {
  CARNIVAL_GAMES,
  CARNIVAL_GAME_INFO,
  type CarnivalGame,
  type CarnivalResult,
  type CarnivalRunStart,
} from "@side-bits/santa-shared";
import { AppShell } from "../components/app-shell";
import { Confetti } from "../components/confetti";
import { GiftCatch } from "../carnival/gift-catch";
import { Leaderboard } from "../carnival/leaderboard";
import { OrnamentMatch } from "../carnival/ornament-match";
import { PresentStack } from "../carnival/present-stack";
import { ReindeerDash } from "../carnival/reindeer-dash";
import { SnowballToss } from "../carnival/snowball-toss";
import { useCarnivalBoards } from "../carnival/use-carnival";
import { ApiError, api, send } from "../lib/api";
import { useSession } from "../lib/session";

export function CarnivalPage() {
  return (
    <AppShell>
      <Carnival />
    </AppShell>
  );
}

const ICONS: Record<CarnivalGame, LucideIcon> = {
  "gift-catch": Gift,
  "ornament-match": Sparkles,
  "reindeer-dash": Footprints,
  "present-stack": Layers,
  "snowball-toss": Snowflake,
};

/** One round of a game. Every game but Ornament Match plays from the server's seed. */
function GameScreen({
  game,
  run,
  onDone,
}: {
  game: CarnivalGame;
  run: CarnivalRunStart;
  onDone: (score: number, misses: number) => void;
}) {
  const scored = (score: number) => onDone(score, 0);
  switch (game) {
    case "gift-catch":
      return <GiftCatch seed={run.seed} onFinish={scored} />;
    case "ornament-match":
      return <OrnamentMatch onFinish={(misses) => onDone(0, misses)} />;
    case "reindeer-dash":
      return <ReindeerDash seed={run.seed} onFinish={scored} />;
    case "present-stack":
      return <PresentStack seed={run.seed} onFinish={scored} />;
    case "snowball-toss":
      return <SnowballToss seed={run.seed} onFinish={scored} />;
  }
}

type Stage =
  | { kind: "ready" }
  | { kind: "starting" }
  | { kind: "playing"; run: CarnivalRunStart }
  | { kind: "submitting" }
  | { kind: "result"; result: CarnivalResult };

function Carnival() {
  const { me } = useSession();
  const [game, setGame] = useState<CarnivalGame>("gift-catch");
  const [stage, setStage] = useState<Stage>({ kind: "ready" });
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const busy = stage.kind === "playing" || stage.kind === "starting" || stage.kind === "submitting";
  const { data, error: boardError, refresh } = useCarnivalBoards(busy);

  const play = async () => {
    setError(null);
    setStage({ kind: "starting" });
    try {
      const run = await api<CarnivalRunStart>(`/api/carnival/${game}/start`, send("POST"));
      setStage({ kind: "playing", run });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't start the game.");
      setStage({ kind: "ready" });
    }
  };

  const submit = useCallback(
    async (runId: string, score: number, misses: number) => {
      setStage({ kind: "submitting" });
      try {
        const result = await api<CarnivalResult>(
          `/api/carnival/${game}/finish`,
          send("POST", { runId, score, misses }),
        );
        setStage({ kind: "result", result });
        if (result.improved) setBurst(Date.now());
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Couldn't save that score.");
        setStage({ kind: "ready" });
      }
    },
    [game],
  );

  if (!me) return null;
  const open = data?.open ?? true;
  const board = data?.boards[game];
  const info = CARNIVAL_GAME_INFO[game];

  return (
    <div className="pt-2">
      <Confetti burst={burst} />
      <div className="flex items-end justify-between gap-6">
        <div>
          <h1 className="santa-display text-4xl font-semibold text-(--santa-cream)">
            Christmas Carnival
          </h1>
          <p className="mt-1 text-(--santa-ice)/85">
            {open
              ? `${CARNIVAL_GAMES.length} quick games, one scoreboard each. Your best score counts.`
              : "The carnival has closed for the year. These are the final standings."}
          </p>
        </div>
        <div role="tablist" aria-label="Games" className="flex shrink-0 gap-2">
          {CARNIVAL_GAMES.map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={g === game}
              disabled={busy}
              onClick={() => {
                setGame(g);
                setStage({ kind: "ready" });
                setError(null);
              }}
              className={`santa-btn santa-btn-small whitespace-nowrap ${g === game ? "santa-btn-gold" : "santa-btn-ghost text-(--santa-ice)"}`}
            >
              {(() => {
                const Icon = ICONS[g];
                return <Icon aria-hidden size={16} />;
              })()}
              {CARNIVAL_GAME_INFO[g].title}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid h-[calc(100dvh-15rem)] min-h-[28rem] grid-cols-[minmax(0,1fr)_22rem] gap-6">
        <section
          aria-label={info.title}
          className="santa-card-dark flex min-h-0 items-center justify-center overflow-hidden p-4"
        >
          {stage.kind === "playing" ? (
            <GameScreen
              game={game}
              run={stage.run}
              onDone={(score, misses) => void submit(stage.run.runId, score, misses)}
            />
          ) : (
            <div className="max-w-md text-center">
              {stage.kind === "result" ? (
                <ResultCard result={stage.result} />
              ) : (
                <>
                  <h2 className="santa-display text-3xl font-semibold text-(--santa-gold)">
                    {info.title}
                  </h2>
                  <p className="mt-2 text-(--santa-ice)">{info.blurb}</p>
                  <p className="mt-2 text-sm text-(--santa-ice)/75">{info.rules}</p>
                </>
              )}
              {error && (
                <p role="alert" className="mt-4 rounded-xl bg-(--santa-red) px-3 py-2 text-sm">
                  {error}
                </p>
              )}
              {open ? (
                <button
                  type="button"
                  onClick={() => void play()}
                  disabled={busy}
                  className="santa-btn santa-btn-primary mt-6"
                >
                  {stage.kind === "starting"
                    ? "Setting up…"
                    : stage.kind === "submitting"
                      ? "Counting your score…"
                      : stage.kind === "result"
                        ? "Play again"
                        : "Play"}
                </button>
              ) : (
                <p className="mt-6 font-semibold text-(--santa-gold)">Scores are final.</p>
              )}
            </div>
          )}
        </section>

        <aside
          className="santa-card-dark flex min-h-0 flex-col"
          aria-label={`${info.title} scores`}
        >
          <div className="flex items-center justify-between border-b border-(--santa-gold)/20 px-4 py-3">
            <h2 className="flex items-center gap-2 font-bold text-(--santa-gold)">
              <Trophy aria-hidden size={18} /> {info.title} leaders
            </h2>
            {board?.mine && (
              <span className="text-xs font-semibold text-(--santa-ice)/80">
                Your best {board.mine.score.toLocaleString()}
                {board.mine.rank !== null && ` · #${board.mine.rank}`}
              </span>
            )}
          </div>
          {boardError && (
            <p role="alert" className="px-4 pt-2 text-sm text-(--santa-ice)">
              {boardError}
            </p>
          )}
          <div className="min-h-0 flex-1 overflow-auto">
            <Leaderboard
              game={game}
              board={board}
              meId={me.id}
              admin={me.role === "admin"}
              onChanged={() => void refresh()}
            />
          </div>
          {me.role === "admin" && (
            <p className="border-t border-(--santa-gold)/20 px-4 py-2 text-xs text-(--santa-ice)/70">
              HR plays off the board. Use ✕ to remove a score that looks wrong.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: CarnivalResult }) {
  return (
    <>
      <p className="text-sm font-bold tracking-widest text-(--santa-ice)/75 uppercase">
        {result.improved ? "New personal best!" : "Nice round!"}
      </p>
      <p className="santa-display mt-1 text-6xl font-semibold text-(--santa-gold)">
        {result.score.toLocaleString()}
      </p>
      <p className="mt-3 text-(--santa-ice)">
        Your best is {result.best.toLocaleString()}
        {result.rank !== null ? (
          <>
            , and you&apos;re <strong className="text-(--santa-gold)">#{result.rank}</strong> on the
            board.
          </>
        ) : (
          ". HR plays off the board."
        )}
      </p>
    </>
  );
}

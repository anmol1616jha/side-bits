import { randomInt } from "node:crypto";
import type { Types } from "mongoose";
import {
  CARNIVAL_GAMES,
  CARNIVAL_RUN_TTL_MS,
  ORNAMENT_MATCH,
  dashMaxScore,
  giftCatchMaxScore,
  ornamentMatchScore,
  snowballMaxScore,
  stackMaxScore,
  type CarnivalBoard,
  type CarnivalBoards,
  type CarnivalFinishInput,
  type CarnivalGame,
  type CarnivalResult,
  type CarnivalRunStart,
} from "@side-bits/santa-shared";
import { CarnivalRun, CarnivalScore } from "../models/carnival.ts";
import { Participant } from "../models/participant.ts";
import { HttpError } from "../utils/http-error.ts";

/** Only active, non-HR people are on the boards. */
const ON_BOARD = { active: true, role: "participant" as const };

export async function startRun(
  participantId: Types.ObjectId,
  game: CarnivalGame,
): Promise<CarnivalRunStart> {
  const run = await CarnivalRun.create({
    participantId,
    game,
    seed: randomInt(1, 2 ** 31),
    startedAt: new Date(),
  });
  return { runId: run._id.toString(), seed: run.seed };
}

/** The official score for a finished run, or an error if the run can't be trusted. */
async function scoreRun(
  participantId: Types.ObjectId,
  game: CarnivalGame,
  input: CarnivalFinishInput,
  now: Date,
): Promise<number> {
  // Claiming the run and finishing it in one step means a run can only ever count once.
  const run = await CarnivalRun.findOneAndUpdate(
    { _id: input.runId, participantId, game, finishedAt: null },
    { $set: { finishedAt: now } },
  );
  if (!run) throw new HttpError(409, "That game has already been scored. Start a new one!");
  const elapsed = now.getTime() - run.startedAt.getTime();
  if (elapsed > CARNIVAL_RUN_TTL_MS) {
    throw new HttpError(400, "That game ran too long to count. Start a new one!");
  }

  const doesntAddUp = () => new HttpError(400, "That score doesn't add up. Give it another go!");
  // `elapsed + 1000`: a small allowance for the clock starting on the server before the first frame.
  switch (game) {
    case "gift-catch": {
      const max = giftCatchMaxScore(run.seed, elapsed + 1000);
      if (input.score > max || input.score % 10 !== 0) throw doesntAddUp();
      return input.score;
    }
    case "ornament-match": {
      if (elapsed < ORNAMENT_MATCH.minMs) {
        throw new HttpError(400, "That was faster than any elf could manage. Give it another go!");
      }
      return ornamentMatchScore(elapsed, input.misses);
    }
    case "reindeer-dash": {
      if (input.score > dashMaxScore(elapsed + 1000)) throw doesntAddUp();
      return input.score;
    }
    case "present-stack": {
      if (input.score > stackMaxScore(elapsed + 1000) || input.score % 10 !== 0) {
        throw doesntAddUp();
      }
      return input.score;
    }
    case "snowball-toss": {
      const max = snowballMaxScore(run.seed, elapsed + 1000);
      if (input.score > max || input.score % 10 !== 0) throw doesntAddUp();
      return input.score;
    }
  }
}

async function rankOf(game: CarnivalGame, score: number, achievedAt: Date): Promise<number> {
  const boardIds = await Participant.find(ON_BOARD).distinct("_id");
  const ahead = await CarnivalScore.countDocuments({
    game,
    participantId: { $in: boardIds },
    $or: [{ score: { $gt: score } }, { score, achievedAt: { $lt: achievedAt } }],
  });
  return ahead + 1;
}

export async function finishRun(
  user: { _id: Types.ObjectId; role: string; active: boolean },
  game: CarnivalGame,
  input: CarnivalFinishInput,
): Promise<CarnivalResult> {
  const now = new Date();
  const score = await scoreRun(user._id, game, input, now);

  // Raise the best only if this beats it; create it on a first game.
  const raised = await CarnivalScore.updateOne(
    { participantId: user._id, game, score: { $lt: score } },
    { $set: { score, achievedAt: now } },
  );
  let improved = raised.modifiedCount > 0;
  if (!improved) {
    try {
      await CarnivalScore.create({ participantId: user._id, game, score, achievedAt: now });
      improved = true;
    } catch (error) {
      // Already has a best at least this good.
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }

  const best = await CarnivalScore.findOne({ participantId: user._id, game }).lean();
  const onBoard = user.role === "participant" && user.active;
  return {
    score,
    best: best?.score ?? score,
    improved,
    rank: onBoard && best ? await rankOf(game, best.score, best.achievedAt) : null,
  };
}

export async function carnivalBoards(
  viewerId: Types.ObjectId,
  open: boolean,
): Promise<CarnivalBoards> {
  const people = await Participant.find(ON_BOARD, { displayName: 1, avatarId: 1 }).lean();
  const byId = new Map(people.map((p) => [p._id.toString(), p]));
  const scores = await CarnivalScore.find({ participantId: { $in: [...byId.keys()] } })
    .sort({ score: -1, achievedAt: 1 })
    .lean();
  const viewer = viewerId.toString();

  const boards = Object.fromEntries(
    CARNIVAL_GAMES.map((game): [CarnivalGame, CarnivalBoard] => {
      const entries = scores
        .filter((s) => s.game === game)
        .map((s, index) => {
          const person = byId.get(s.participantId.toString());
          return {
            participantId: s.participantId.toString(),
            displayName: person?.displayName || "Mystery elf",
            avatarId: person?.avatarId ?? null,
            score: s.score,
            rank: index + 1,
          };
        });
      const own = entries.find((e) => e.participantId === viewer);
      return [game, { entries, mine: own ? { score: own.score, rank: own.rank } : null }];
    }),
  ) as Record<CarnivalGame, CarnivalBoard>;

  // HR plays off the board, but still sees their own best.
  if (!byId.has(viewer)) {
    const own = await CarnivalScore.find({ participantId: viewerId }).lean();
    for (const s of own) boards[s.game as CarnivalGame].mine = { score: s.score, rank: null };
  }
  return { open, boards };
}

export async function removeScore(game: CarnivalGame, participantId: string): Promise<boolean> {
  const result = await CarnivalScore.deleteOne({ game, participantId });
  return result.deletedCount > 0;
}

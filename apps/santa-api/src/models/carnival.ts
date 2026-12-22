import { Schema, model } from "mongoose";
import { CARNIVAL_GAMES } from "@side-bits/santa-shared";

/**
 * Christmas Carnival data. Kept in its own collections so it can be dropped after the event
 * without touching profiles, gifts or the reveal.
 */

/** One game started by one person. The server's clock and seed are what scores are checked against. */
const carnivalRunSchema = new Schema({
  participantId: { type: Schema.Types.ObjectId, required: true },
  game: { type: String, enum: CARNIVAL_GAMES, required: true },
  seed: { type: Number, required: true },
  startedAt: { type: Date, required: true },
  finishedAt: { type: Date, default: null },
});
// Old runs clean themselves up after a day.
carnivalRunSchema.index({ startedAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export const CarnivalRun = model("CarnivalRun", carnivalRunSchema);

/** Each person's best score per game. */
const carnivalScoreSchema = new Schema({
  participantId: { type: Schema.Types.ObjectId, required: true },
  game: { type: String, enum: CARNIVAL_GAMES, required: true },
  score: { type: Number, required: true },
  /** When this best was set: on a tie, whoever got there first ranks higher. */
  achievedAt: { type: Date, required: true },
});
carnivalScoreSchema.index({ game: 1, participantId: 1 }, { unique: true });
carnivalScoreSchema.index({ game: 1, score: -1, achievedAt: 1 });

export const CarnivalScore = model("CarnivalScore", carnivalScoreSchema);

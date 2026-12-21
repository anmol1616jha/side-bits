import { randomInt } from "node:crypto";

/**
 * A random Secret Santa draw: each person gives to the next one in a single shuffled loop
 * (Sattolo's algorithm). Nobody draws themselves and there are no two-person swaps.
 */
export function drawLoop<T>(people: readonly T[]): { santa: T; recipient: T }[] {
  if (people.length < 2) throw new Error("A Secret Santa draw needs at least two people.");
  const order = [...people];
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i); // 0 ≤ j < i: never stays in place, which yields a single cycle
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.map((santa, index) => ({ santa, recipient: order[(index + 1) % order.length]! }));
}

/** Throws unless every person gives exactly once, receives exactly once and never to themselves. */
export function verifyDraw<T>(
  people: readonly T[],
  pairs: readonly { santa: T; recipient: T }[],
): void {
  const santas = new Set(pairs.map((p) => p.santa));
  const recipients = new Set(pairs.map((p) => p.recipient));
  const ok =
    pairs.length === people.length &&
    santas.size === people.length &&
    recipients.size === people.length &&
    people.every((p) => santas.has(p) && recipients.has(p)) &&
    pairs.every((p) => p.santa !== p.recipient);
  if (!ok) throw new Error("The draw failed verification.");
}

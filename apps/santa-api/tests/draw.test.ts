import { describe, expect, it } from "vitest";
import { drawLoop, verifyDraw } from "../src/services/draw.ts";

describe("drawLoop", () => {
  it("always gives a valid single loop", () => {
    const people = Array.from({ length: 29 }, (_, i) => `p${i}`);
    for (let run = 0; run < 500; run++) {
      const pairs = drawLoop(people);
      verifyDraw(people, pairs);
      // Following the loop from anyone visits all 29 people: no small closed groups or swaps.
      const next = new Map(pairs.map((p) => [p.santa, p.recipient]));
      const seen = new Set<string>();
      let at = people[0]!;
      while (!seen.has(at)) {
        seen.add(at);
        at = next.get(at)!;
      }
      expect(seen.size).toBe(29);
    }
  });

  it("verifyDraw catches self-assignment", () => {
    expect(() =>
      verifyDraw(
        ["a", "b"],
        [
          { santa: "a", recipient: "a" },
          { santa: "b", recipient: "b" },
        ],
      ),
    ).toThrow();
  });
});

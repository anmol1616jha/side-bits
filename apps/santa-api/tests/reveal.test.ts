import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { RevealConsoleState } from "@side-bits/santa-shared";
import { Assignment } from "../src/models/assignment.ts";
import { AuditLog } from "../src/models/audit-log.ts";
import { updateEventSettings } from "../src/services/event-settings.ts";
import { app, login, makeUser, resetDb, startDb, stopDb } from "./helpers.ts";

beforeAll(startDb);
afterAll(stopDb);

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const names = ["asha", "ben", "chitra", "dev"];
let tokens: Record<string, string>;
let ids: Record<string, string>;
let santaOf: Record<string, string>; // recipient name -> santa name

beforeEach(async () => {
  await resetDb();
  await updateEventSettings({ stateOverride: "ADDITIONAL_GIFTS" });
  tokens = {};
  ids = {};
  for (const name of ["hr", ...names]) {
    const user = await makeUser(
      `${name}@example.com`,
      name === "hr" ? { role: "admin", participates: false } : {},
    );
    ids[name] = user._id.toString();
    tokens[name] = await login(`${name}@example.com`);
  }
  await request(app)
    .post("/api/admin/assignments/generate")
    .set(bearer(tokens.hr!))
    .send({ confirm: true })
    .expect(201);
  const byId = Object.fromEntries(Object.entries(ids).map(([n, id]) => [id, n]));
  santaOf = {};
  for (const a of await Assignment.find().lean())
    santaOf[byId[a.recipientId.toString()]!] = byId[a.santaId.toString()]!;
  for (const name of names) {
    await request(app)
      .put("/api/gifts/main")
      .set(bearer(tokens[name]!))
      .send({ url: `https://example.com/main-${name}`, message: `Main from ${name}` })
      .expect(200);
  }
});

async function sendExtra(from: string, to: string, n: number) {
  await request(app)
    .post("/api/gifts/additional")
    .set(bearer(tokens[from]!))
    .send({
      recipientId: ids[to],
      url: `https://example.com/${from}-${n}`,
      message: `Extra ${n} from ${from}`,
    })
    .expect(201);
}

const hr = () => bearer(tokens.hr!);
async function step(expect: unknown) {
  return request(app).post("/api/admin/reveal/step").set(hr()).send({ expect });
}

describe("live reveal", () => {
  it("is closed before the live reveal starts", async () => {
    const res = await request(app).post("/api/admin/reveal/select").set(hr()).send({});
    expect(res.status).toBe(403);
  });

  it("one card per sender, Santa first; every sender stays hidden until unmasked", async () => {
    // Asha's Santa also sends her an extra gift; one other person sends two.
    const santa = santaOf.asha!;
    const other = names.find((n) => n !== "asha" && n !== santa)!;
    await sendExtra(other, "asha", 1);
    await sendExtra(santa, "asha", 2);
    await sendExtra(other, "asha", 3);
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });

    const selected = (
      await request(app).post("/api/admin/reveal/select").set(hr()).send({ recipientId: ids.asha })
    ).body as RevealConsoleState;
    const gifts = selected.current!.gifts;
    // The Santa's main gift and their extra form card 0; the other sender's two gifts card 1.
    expect(gifts.map((g) => g.group)).toEqual([0, 0, 1, 1]);
    expect(gifts[0]!.kind).toBe("main");
    // HR sees everything during the live reveal; the flags say what the screen may show.
    expect(gifts[0]!.sender.id).toBe(ids[santa]);
    expect(gifts[2]!.sender.id).toBe(ids[other]);
    expect(gifts.every((g) => g.url && !g.opened && !g.senderRevealed)).toBe(true);

    const seen: string[] = [];
    let current = selected;
    while (current.current!.next.type !== "none") {
      seen.push(current.current!.next.type);
      const res = await step(current.current!.next);
      expect(res.status).toBe(200);
      current = res.body;
      if (seen.length === 1 || seen.length === 3) {
        // A card opens whole, still unsigned, whoever sent it.
        const group = seen.length === 1 ? 0 : 1;
        const card = current.current!.gifts.filter((g) => g.group === group);
        expect(card.every((g) => g.opened && !g.senderRevealed)).toBe(true);
      }
    }
    // Open and unmask each card in turn: then she's done.
    expect(seen).toEqual(["open_group", "reveal_sender", "open_group", "reveal_sender"]);
    expect(current.current!.gifts.every((g) => g.opened && g.senderRevealed)).toBe(true);
    expect(current.pool.find((p) => p.id === ids.asha)!.status).toBe("revealed");

    // HR can look back at anyone's gifts during the reveal.
    const look = await request(app).get(`/api/admin/reveal/recipient/${ids.asha}`).set(hr());
    expect(look.status).toBe(200);
    expect(look.body.groups).toHaveLength(2);
    expect(look.body.groups[0].sender.id).toBe(ids[santa]);
  });

  it("ignores a double click", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    const s = (
      await request(app).post("/api/admin/reveal/select").set(hr()).send({ recipientId: ids.ben })
    ).body as RevealConsoleState;
    const first = await step(s.current!.next);
    const second = await step(s.current!.next);
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.state.current.next.type).toBe("reveal_sender");
  });

  it("a stale console can't swap the person on stage", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    const sel = (body: object) =>
      request(app).post("/api/admin/reveal/select").set(hr()).send(body);
    expect((await sel({ recipientId: ids.ben, onStage: null })).status).toBe(200);
    // A second tab that still thinks nobody is on stage presses "random".
    const stale = await sel({ onStage: null });
    expect(stale.status).toBe(409);
    expect(stale.body.state.current.recipient.id).toBe(ids.ben);
    // The up-to-date console can still move on.
    const fresh = await sel({ recipientId: ids.asha, onStage: ids.ben });
    expect(fresh.status).toBe(200);
    expect(fresh.body.current.recipient.id).toBe(ids.asha);
  });

  it("random never picks a revealed person; 'later' goes back to the pool; progress survives", async () => {
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    // Fully reveal Asha.
    let s = (
      await request(app).post("/api/admin/reveal/select").set(hr()).send({ recipientId: ids.asha })
    ).body as RevealConsoleState;
    while (s.current!.next.type !== "none") s = (await step(s.current!.next)).body;
    // Open Ben's gift, then skip him.
    s = (
      await request(app).post("/api/admin/reveal/select").set(hr()).send({ recipientId: ids.ben })
    ).body;
    s = (await step(s.current!.next)).body;
    s = (await request(app).post("/api/admin/reveal/skip").set(hr())).body;
    expect(s.pool.find((p) => p.id === ids.ben)!.status).toBe("waiting");
    expect(s.current).toBeNull();

    for (let i = 0; i < 30; i++) {
      const r = (await request(app).post("/api/admin/reveal/select").set(hr()).send({}))
        .body as RevealConsoleState;
      expect(r.current!.recipient.id).not.toBe(ids.asha);
    }
    // Coming back to Ben resumes where it stopped: his gift is still open.
    s = (
      await request(app).post("/api/admin/reveal/select").set(hr()).send({ recipientId: ids.ben })
    ).body;
    expect(s.current!.gifts[0]!.opened).toBe(true);
    expect(s.current!.next.type).toBe("reveal_sender");

    const manualRevealed = await request(app)
      .post("/api/admin/reveal/select")
      .set(hr())
      .send({ recipientId: ids.asha });
    expect(manualRevealed.status).toBe(409);
    expect(await AuditLog.countDocuments({ action: /^reveal\./ })).toBeGreaterThan(5);
  });
});

describe("public reveal and memory", () => {
  it("keeps senders hidden from participants until the public reveal", async () => {
    await sendExtra("ben", "asha", 1);
    await updateEventSettings({ stateOverride: "LIVE_REVEAL" });
    expect((await request(app).get("/api/gifts/received").set(bearer(tokens.asha!))).status).toBe(
      403,
    );
    expect(
      (await request(app).get(`/api/memory/${ids.asha}`).set(bearer(tokens.ben!))).status,
    ).toBe(403);
    expect((await request(app).get("/api/admin/reveal").set(bearer(tokens.asha!))).status).toBe(
      403,
    );

    await updateEventSettings({ stateOverride: "PUBLIC_REVEAL" });
    const mine = await request(app).get("/api/gifts/received").set(bearer(tokens.asha!));
    expect(mine.status).toBe(200);
    expect(mine.body.groups[0].gifts[0].kind).toBe("main");
    expect(mine.body.groups[0].sender.id).toBe(ids[santaOf.asha!]);
    expect(
      (await request(app).get(`/api/memory/${ids.asha}`).set(bearer(tokens.ben!))).status,
    ).toBe(403);

    await updateEventSettings({ stateOverride: "MEMORY_READ_ONLY" });
    const wall = await request(app).get(`/api/memory/${ids.asha}`).set(bearer(tokens.ben!));
    expect(wall.status).toBe(200);
    expect(JSON.stringify(wall.body)).not.toContain("@example.com");
    // Read-only: no more gifts or profile edits.
    expect(
      (
        await request(app)
          .put("/api/gifts/main")
          .set(bearer(tokens.asha!))
          .send({ url: "https://x.com", message: "late" })
      ).status,
    ).toBe(403);
  });

  it("export is HR-only and only after the public reveal", async () => {
    expect((await request(app).get("/api/admin/export").set(hr())).status).toBe(403);
    await updateEventSettings({ stateOverride: "PUBLIC_REVEAL" });
    expect((await request(app).get("/api/admin/export").set(bearer(tokens.asha!))).status).toBe(
      403,
    );
    const res = await request(app).get("/api/admin/export").set(hr());
    expect(res.status).toBe(200);
    expect(res.body.gifts).toHaveLength(4);
  });
});

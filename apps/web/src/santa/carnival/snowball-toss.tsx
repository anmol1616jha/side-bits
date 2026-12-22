"use client";

import { useEffect, useRef } from "react";
import { POP_MOVE_MS, SNOWBALL_TOSS, snowballSchedule, type PopUp } from "@side-bits/santa-shared";

const W = SNOWBALL_TOSS.width;
const H = SNOWBALL_TOSS.height;
const COUNTDOWN_MS = 3000;
const FLIGHT_MS = 240;
const MAX_IN_FLIGHT = 3;
const WIN_W = 112;
const WIN_H = 100;
/** Window centres: three across, two floors. */
const WINDOWS = [0, 1, 2, 3, 4, 5].map((i) => ({
  x: 220 + (i % 3) * 180,
  y: 150 + Math.floor(i / 3) * 140,
}));
const FROM = { x: W / 2, y: H + 10 };

interface Throw {
  x: number;
  y: number;
  age: number;
}
interface Splat {
  x: number;
  y: number;
  age: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

/** How far up (0–1) a pop-up is at game time `ms`, or 0 if it's hidden. */
function raised(p: PopUp, ms: number): number {
  const t = ms - p.at;
  if (t < 0) return 0;
  if (t < POP_MOVE_MS) return t / POP_MOVE_MS;
  if (t < POP_MOVE_MS + p.upMs) return 1;
  if (t < POP_MOVE_MS * 2 + p.upMs) return 1 - (t - POP_MOVE_MS - p.upMs) / POP_MOVE_MS;
  return 0;
}

/**
 * Canvas game: click to throw a snowball at the house. Elves and golden elves score; hitting a
 * reindeer costs a life. Every pop-up comes from the server's seed.
 */
export function SnowballToss({
  seed,
  onFinish,
}: {
  seed: number;
  onFinish: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const pops = snowballSchedule(seed);
    const hit = new Set<number>();
    const flakes = Array.from({ length: 50 }, (_, i) => ({
      x: (i * 137.5) % W,
      y: (i * 91.3) % H,
      r: 1 + (i % 3),
      v: 16 + (i % 5) * 7,
    }));
    let countdown = COUNTDOWN_MS;
    let gameMs = 0;
    let throws: Throw[] = [];
    let splats: Splat[] = [];
    let popups: Popup[] = [];
    let aim = { x: W / 2, y: H / 2 };
    let score = 0;
    let lives: number = SNOWBALL_TOSS.lives;
    let hurt = 0;
    let done = false;
    let last = performance.now();
    let frame = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    const toGame = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    };
    const onMove = (e: PointerEvent) => {
      aim = toGame(e);
    };
    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      aim = toGame(e);
      if (countdown > 0 || done || throws.length >= MAX_IN_FLIGHT) return;
      throws.push({ ...aim, age: 0 });
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onDown);

    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => finishRef.current(score), 700);
    };

    /** The snowball lands: did it hit something that's up in a window? */
    const land = (t: Throw) => {
      splats.push({ x: t.x, y: t.y, age: 0 });
      WINDOWS.forEach((win, w) => {
        if (Math.abs(t.x - win.x) > WIN_W / 2 || Math.abs(t.y - win.y) > WIN_H / 2) return;
        const index = pops.findIndex(
          (p, i) => p.window === w && !hit.has(i) && raised(p, gameMs) > 0.35,
        );
        if (index === -1) return;
        hit.add(index);
        const p = pops[index]!;
        if (p.kind === "reindeer") {
          lives -= 1;
          hurt = 400;
          popups.push({ x: win.x, y: win.y - 40, text: "Not Rudolph!", color: "#E5484D", age: 0 });
        } else {
          const pts = SNOWBALL_TOSS.points[p.kind];
          score += pts;
          const color = p.kind === "golden" ? "#F4C96B" : "#FFF8EA";
          popups.push({ x: win.x, y: win.y - 40, text: `+${pts}`, color, age: 0 });
        }
      });
    };

    const update = (dt: number) => {
      const step = dt / 1000;
      for (const f of flakes) {
        f.y += f.v * step;
        if (f.y > H) f.y = -4;
      }
      splats = splats.map((s) => ({ ...s, age: s.age + dt })).filter((s) => s.age < 500);
      popups = popups
        .map((p) => ({ ...p, age: p.age + dt, y: p.y - 40 * step }))
        .filter((p) => p.age < 800);
      hurt = Math.max(0, hurt - dt);
      if (countdown > 0) {
        countdown -= dt;
        return;
      }
      if (done) return;
      gameMs = Math.min(SNOWBALL_TOSS.durationMs, gameMs + dt);
      const flying: Throw[] = [];
      for (const t of throws) {
        t.age += dt;
        if (t.age >= FLIGHT_MS) land(t);
        else flying.push(t);
      }
      throws = flying;
      if (lives <= 0 || gameMs >= SNOWBALL_TOSS.durationMs) finish();
    };

    const draw = () => {
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0d1f3a");
      sky.addColorStop(1, "#24496a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      if (hurt > 0) {
        ctx.fillStyle = `rgba(229,72,77,${(hurt / 400) * 0.3})`;
        ctx.fillRect(0, 0, W, H);
      }

      drawHouse(ctx);
      WINDOWS.forEach((win, w) => {
        drawWindowBack(ctx, win.x, win.y);
        pops.forEach((p, i) => {
          if (p.window !== w || hit.has(i)) return;
          const r = raised(p, gameMs);
          if (r > 0) drawPop(ctx, p, win.x, win.y, r, gameMs);
        });
        drawWindowFrame(ctx, win.x, win.y);
      });

      // Snow bank in front
      ctx.fillStyle = "#eef5f8";
      ctx.beginPath();
      ctx.moveTo(0, H - 34);
      for (let x = 0; x <= W; x += 50) ctx.quadraticCurveTo(x + 25, H - 50, x + 50, H - 34);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const t of throws) {
        const k = t.age / FLIGHT_MS;
        const x = FROM.x + (t.x - FROM.x) * k;
        const y = FROM.y + (t.y - FROM.y) * k - Math.sin(Math.PI * k) * 60;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(x, y, 14 - 6 * k, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const s of splats) {
        ctx.globalAlpha = 1 - s.age / 500;
        ctx.fillStyle = "#FFFFFF";
        for (let k = 0; k < 7; k += 1) {
          const a = (k / 7) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(s.x + Math.cos(a) * 12, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      for (const p of popups) {
        ctx.globalAlpha = 1 - p.age / 800;
        ctx.fillStyle = p.color;
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      }

      // Crosshair
      if (!done && countdown <= 0) {
        ctx.strokeStyle = "#F4C96B";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(aim.x, aim.y, 14, 0, Math.PI * 2);
        ctx.moveTo(aim.x - 22, aim.y);
        ctx.lineTo(aim.x - 8, aim.y);
        ctx.moveTo(aim.x + 8, aim.y);
        ctx.lineTo(aim.x + 22, aim.y);
        ctx.moveTo(aim.x, aim.y - 22);
        ctx.lineTo(aim.x, aim.y - 8);
        ctx.moveTo(aim.x, aim.y + 8);
        ctx.lineTo(aim.x, aim.y + 22);
        ctx.stroke();
      }

      // HUD
      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#F4C96B";
      ctx.fillText(`${score}`, 20, 36);
      // Under the score: the roof's peak sits where Gift Catch puts its timer.
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.fillStyle = "#FFF8EA";
      ctx.fillText(`${Math.ceil((SNOWBALL_TOSS.durationMs - gameMs) / 1000)}s left`, 20, 62);
      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#E5484D";
      ctx.fillText(
        "♥".repeat(Math.max(0, lives)) + "♡".repeat(SNOWBALL_TOSS.lives - Math.max(0, lives)),
        W - 20,
        36,
      );

      if (countdown > 0) {
        ctx.fillStyle = "rgba(13,31,58,0.55)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FFF8EA";
        ctx.textAlign = "center";
        ctx.font = "800 96px Georgia, serif";
        ctx.fillText(`${Math.ceil(countdown / 1000)}`, W / 2, H / 2 + 10);
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText("Click to throw · hit the elves, spare the reindeer", W / 2, H / 2 + 60);
      } else if (done) {
        ctx.fillStyle = "rgba(13,31,58,0.55)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#F4C96B";
        ctx.textAlign = "center";
        ctx.font = "800 56px Georgia, serif";
        ctx.fillText(lives <= 0 ? "Out of lives!" : "Time's up!", W / 2, H / 2);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      update(dt);
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    canvas.focus();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      aria-label="Snowball Toss game. Click the windows to throw snowballs at the elves."
      className="aspect-[8/5] max-h-full w-full max-w-full cursor-none rounded-2xl outline-none"
    />
  );
}

function drawHouse(ctx: CanvasRenderingContext2D) {
  // Walls
  ctx.fillStyle = "#8f3a33";
  ctx.fillRect(110, 90, 580, 380);
  ctx.fillStyle = "#7d322c";
  for (let y = 100; y < 470; y += 22) ctx.fillRect(110, y, 580, 2);
  // Roof with snow
  ctx.fillStyle = "#3b2a2a";
  ctx.beginPath();
  ctx.moveTo(80, 96);
  ctx.lineTo(400, 20);
  ctx.lineTo(720, 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(74, 98);
  ctx.lineTo(400, 16);
  ctx.lineTo(726, 98);
  ctx.lineTo(706, 102);
  ctx.lineTo(400, 30);
  ctx.lineTo(94, 102);
  ctx.closePath();
  ctx.fill();
  // Wreath on the gable
  ctx.strokeStyle = "#2f6b3f";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(400, 66, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#E5484D";
  ctx.beginPath();
  ctx.arc(400, 80, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindowBack(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const glow = ctx.createLinearGradient(0, y - WIN_H / 2, 0, y + WIN_H / 2);
  glow.addColorStop(0, "#ffd88a");
  glow.addColorStop(1, "#f0a64a");
  ctx.fillStyle = glow;
  ctx.fillRect(x - WIN_W / 2, y - WIN_H / 2, WIN_W, WIN_H);
}

function drawWindowFrame(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = "#f3e7d2";
  ctx.lineWidth = 6;
  ctx.strokeRect(x - WIN_W / 2, y - WIN_H / 2, WIN_W, WIN_H);
  // Sill with snow
  ctx.fillStyle = "#f3e7d2";
  ctx.fillRect(x - WIN_W / 2 - 8, y + WIN_H / 2, WIN_W + 16, 8);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(x, y + WIN_H / 2, WIN_W / 2 + 6, 6, 0, Math.PI, 0);
  ctx.fill();
}

/** Draws a pop-up, clipped to its window, `r` (0–1) of the way up. */
function drawPop(
  ctx: CanvasRenderingContext2D,
  p: PopUp,
  x: number,
  y: number,
  r: number,
  ms: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - WIN_W / 2, y - WIN_H / 2, WIN_W, WIN_H);
  ctx.clip();
  const cy = y + WIN_H / 2 + 30 - r * 72;
  if (p.kind === "reindeer") {
    ctx.fillStyle = "#8a5a3c";
    ctx.beginPath();
    ctx.ellipse(x, cy, 26, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d8b98c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, cy - 24);
    ctx.lineTo(x - 22, cy - 46);
    ctx.moveTo(x - 18, cy - 36);
    ctx.lineTo(x - 30, cy - 40);
    ctx.moveTo(x + 12, cy - 24);
    ctx.lineTo(x + 22, cy - 46);
    ctx.moveTo(x + 18, cy - 36);
    ctx.lineTo(x + 30, cy - 40);
    ctx.stroke();
    ctx.fillStyle = "#1b1b1b";
    ctx.beginPath();
    ctx.arc(x - 9, cy - 6, 3, 0, Math.PI * 2);
    ctx.arc(x + 9, cy - 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E5484D";
    ctx.shadowColor = "#E5484D";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, cy + 12, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const golden = p.kind === "golden";
    if (golden) {
      ctx.shadowColor = "#F4C96B";
      ctx.shadowBlur = 20;
    }
    // Face
    ctx.fillStyle = golden ? "#F8D88D" : "#f2c9a0";
    ctx.beginPath();
    ctx.arc(x, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Ears
    ctx.beginPath();
    ctx.moveTo(x - 22, cy - 4);
    ctx.lineTo(x - 36, cy - 14);
    ctx.lineTo(x - 22, cy + 6);
    ctx.moveTo(x + 22, cy - 4);
    ctx.lineTo(x + 36, cy - 14);
    ctx.lineTo(x + 22, cy + 6);
    ctx.fill();
    // Hat
    ctx.fillStyle = golden ? "#B8323C" : "#2f8a4f";
    ctx.beginPath();
    ctx.moveTo(x - 24, cy - 10);
    ctx.quadraticCurveTo(x, cy - 30, x + 24, cy - 10);
    ctx.lineTo(x + 18 + Math.sin(ms / 200) * 4, cy - 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(x + 18 + Math.sin(ms / 200) * 4, cy - 52, 5, 0, Math.PI * 2);
    ctx.fill();
    // Eyes and grin
    ctx.fillStyle = "#1b1b1b";
    ctx.beginPath();
    ctx.arc(x - 8, cy - 2, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 8, cy - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a3a2a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, cy + 6, 8, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

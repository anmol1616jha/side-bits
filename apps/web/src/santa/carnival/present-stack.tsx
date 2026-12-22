"use client";

import { useEffect, useRef } from "react";
import { PRESENT_STACK, stackSpawns, stackSpeed } from "@side-bits/santa-shared";

const W = PRESENT_STACK.width;
const H = PRESENT_STACK.height;
const GH = PRESENT_STACK.giftHeight;
const GROUND = H - 46;
const EDGE = 30;
const COLORS = ["#E5484D", "#3FA374", "#5B8DEF", "#B07CF0", "#F4C96B"];
/** Keep this many gifts on screen below the one sliding. */
const VISIBLE_LEVELS = 8;

interface Block {
  x: number;
  w: number;
  color: number;
}
interface Falling extends Block {
  y: number;
  vy: number;
  spin: number;
  angle: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  age: number;
}

/**
 * Canvas game: a present slides back and forth above the tower. Click or press Space to drop it.
 * Whatever hangs over the edge is sliced off; miss completely and the game ends.
 */
export function PresentStack({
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

    const spawns = stackSpawns(seed, 1000);
    const flakes = Array.from({ length: 50 }, (_, i) => ({
      x: (i * 137.5) % W,
      y: (i * 91.3) % H,
      r: 1 + (i % 3),
      v: 14 + (i % 5) * 6,
    }));
    const tower: Block[] = [
      { x: (W - PRESENT_STACK.baseWidth) / 2, w: PRESENT_STACK.baseWidth, color: 0 },
    ];
    let moving: (Block & { dir: number; speed: number }) | null = null;
    let falling: Falling[] = [];
    let popups: Popup[] = [];
    let settle: number = PRESENT_STACK.settleMs;
    let score = 0;
    let streak = 0;
    let camY = 0;
    let done = false;
    let started = false;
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

    /** World y of the top of the gift at `level` (0 = the base). */
    const topOf = (level: number) => GROUND - (level + 1) * GH;

    const spawn = () => {
      const level = tower.length;
      const below = tower[level - 1]!;
      const { fromLeft, jitter } = spawns[(level - 1) % spawns.length]!;
      moving = {
        x: fromLeft ? EDGE : W - EDGE - below.w,
        w: below.w,
        color: level % COLORS.length,
        dir: fromLeft ? 1 : -1,
        speed: stackSpeed(level) * jitter,
      };
    };

    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => finishRef.current(score), 1100);
    };

    const drop = () => {
      if (done || !moving) return;
      started = true;
      const level = tower.length;
      const below = tower[level - 1]!;
      const gift = moving;
      moving = null;
      const y = topOf(level);
      const left = Math.max(gift.x, below.x);
      const right = Math.min(gift.x + gift.w, below.x + below.w);

      if (right - left <= 0) {
        falling.push({ ...gift, y, vy: 0, spin: gift.dir * 2, angle: 0 });
        finish();
        return;
      }
      if (Math.abs(gift.x - below.x) <= PRESENT_STACK.perfectPx) {
        streak += 1;
        let { x, w } = below;
        if (streak % PRESENT_STACK.regrowStreak === 0 && w < PRESENT_STACK.baseWidth) {
          const grow = Math.min(PRESENT_STACK.regrowPx, PRESENT_STACK.baseWidth - w);
          x -= grow / 2;
          w += grow;
        }
        tower.push({ x, w, color: gift.color });
        score += PRESENT_STACK.points.perfect;
        popups.push({
          x: x + w / 2,
          y: y - 8,
          text: streak > 1 ? `Perfect ×${streak}!` : "Perfect!",
          age: 0,
        });
      } else {
        streak = 0;
        tower.push({ x: left, w: right - left, color: gift.color });
        score += PRESENT_STACK.points.place;
        // The overhang falls away.
        const cutLeft = gift.x < left;
        const cut = cutLeft
          ? { x: gift.x, w: left - gift.x }
          : { x: right, w: gift.x + gift.w - right };
        falling.push({
          ...cut,
          color: gift.color,
          y,
          vy: 0,
          spin: cutLeft ? -3 : 3,
          angle: 0,
        });
      }
      settle = PRESENT_STACK.settleMs;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter" && e.key !== "ArrowDown") return;
      e.preventDefault();
      if (!e.repeat) drop();
    };
    const onPointer = (e: PointerEvent) => {
      e.preventDefault();
      drop();
    };
    window.addEventListener("keydown", onKey);
    canvas.addEventListener("pointerdown", onPointer);

    const update = (dt: number) => {
      const step = dt / 1000;
      for (const f of flakes) {
        f.y += f.v * step;
        if (f.y > H) f.y = -4;
      }
      popups = popups
        .map((p) => ({ ...p, age: p.age + dt, y: p.y - 30 * step }))
        .filter((p) => p.age < 900);
      falling = falling
        .map((f) => ({
          ...f,
          vy: f.vy + 1400 * step,
          y: f.y + f.vy * step,
          angle: f.angle + f.spin * step,
        }))
        .filter((f) => f.y - camY < H + 200);
      const target = Math.max(0, (tower.length - VISIBLE_LEVELS) * GH);
      camY += (target - camY) * Math.min(1, step * 6);

      if (done) return;
      if (!moving) {
        settle -= dt;
        if (settle <= 0) spawn();
        return;
      }
      moving.x += moving.dir * moving.speed * step;
      const max = W - EDGE - moving.w;
      if (moving.x <= EDGE) {
        moving.x = EDGE;
        moving.dir = 1;
      } else if (moving.x >= max) {
        moving.x = max;
        moving.dir = -1;
      }
    };

    const draw = () => {
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0d1f3a");
      sky.addColorStop(1, "#2a4d6e");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // The world scrolls down as the tower grows.
      ctx.save();
      ctx.translate(0, camY);
      ctx.fillStyle = "#eef5f8";
      ctx.beginPath();
      ctx.moveTo(0, GROUND);
      for (let x = 0; x <= W; x += 50) ctx.quadraticCurveTo(x + 25, GROUND - 10, x + 50, GROUND);
      ctx.lineTo(W, GROUND + 400);
      ctx.lineTo(0, GROUND + 400);
      ctx.fill();

      // Height markers every 5 presents
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "left";
      for (let level = 5; level < tower.length + 6; level += 5) {
        const y = topOf(level - 1);
        ctx.strokeStyle = "rgba(244,201,107,0.25)";
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(244,201,107,0.6)";
        ctx.fillText(`${level}`, 8, y - 4);
      }

      tower.forEach((b, level) => drawGift(ctx, b.x, topOf(level), b.w, b.color, level === 0));
      for (const f of falling) {
        ctx.save();
        ctx.translate(f.x + f.w / 2, f.y + GH / 2);
        ctx.rotate(f.angle);
        drawGift(ctx, -f.w / 2, -GH / 2, f.w, f.color, false);
        ctx.restore();
      }
      if (moving) {
        const y = topOf(tower.length);
        const cx = moving.x + moving.w / 2;
        // Crane rope from the top of the screen
        ctx.strokeStyle = "rgba(255,248,234,0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, -camY);
        ctx.lineTo(cx, y - 10);
        ctx.stroke();
        drawGift(ctx, moving.x, y, moving.w, moving.color, false);
        drawBow(ctx, cx, y, moving.color);
      }
      for (const p of popups) {
        ctx.globalAlpha = 1 - p.age / 900;
        ctx.fillStyle = "#F4C96B";
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#F4C96B";
      ctx.fillText(`${score}`, 20, 36);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FFF8EA";
      ctx.fillText(`${tower.length - 1} high`, W - 20, 36);

      if (!started && moving) {
        ctx.textAlign = "center";
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillStyle = "#FFF8EA";
        ctx.fillText("Click or press Space to drop the present", W / 2, 90);
      }
      if (done) {
        ctx.fillStyle = "rgba(13,31,58,0.55)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#F4C96B";
        ctx.textAlign = "center";
        ctx.font = "800 56px Georgia, serif";
        ctx.fillText("Toppled!", W / 2, H / 2);
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillStyle = "#FFF8EA";
        const height = tower.length - 1;
        ctx.fillText(`${height} present${height === 1 ? "" : "s"} high`, W / 2, H / 2 + 40);
      }
    };

    const tick = (now: number) => {
      // Clamp so a background tab doesn't jump the game forward.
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
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onPointer);
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      aria-label="Present Stack game. Click or press space to drop each present onto the tower."
      className="aspect-[8/5] max-h-full w-full max-w-full rounded-2xl outline-none"
    />
  );
}

function drawGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  color: number,
  base: boolean,
) {
  if (base) {
    // A wooden sled as the base
    ctx.fillStyle = "#8a5a3c";
    ctx.fillRect(x, y + 4, w, GH - 12);
    ctx.strokeStyle = "#F4C96B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + GH - 2);
    ctx.lineTo(x + w - 6, y + GH - 2);
    ctx.quadraticCurveTo(x + w + 10, y + GH - 2, x + w + 6, y + GH - 14);
    ctx.stroke();
    return;
  }
  const golden = COLORS[color] === "#F4C96B";
  ctx.fillStyle = COLORS[color]!;
  ctx.fillRect(x, y, w, GH);
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.fillRect(x, y + GH - 5, w, 5);
  ctx.fillStyle = golden ? "#B8323C" : "#FFF8EA";
  const ribbon = Math.min(10, w / 4);
  ctx.fillRect(x + w / 2 - ribbon / 2, y, ribbon, GH);
}

function drawBow(ctx: CanvasRenderingContext2D, cx: number, y: number, color: number) {
  ctx.fillStyle = COLORS[color] === "#F4C96B" ? "#B8323C" : "#FFF8EA";
  ctx.beginPath();
  ctx.ellipse(cx - 8, y - 3, 9, 5, -0.5, 0, Math.PI * 2);
  ctx.ellipse(cx + 8, y - 3, 9, 5, 0.5, 0, Math.PI * 2);
  ctx.fill();
}

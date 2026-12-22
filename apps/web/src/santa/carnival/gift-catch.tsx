"use client";

import { useEffect, useRef } from "react";
import {
  GIFT_CATCH,
  giftCatchSchedule,
  giftCatchSpeed,
  type FallingItem,
} from "@side-bits/santa-shared";

const W = GIFT_CATCH.width;
const H = GIFT_CATCH.height;
const SLEIGH_W = 120;
const SLEIGH_TOP = H - 78;
const ITEM_R = 20;
const KEY_SPEED = 720;
const COUNTDOWN_MS = 3000;
const GIFT_COLORS = ["#E5484D", "#3FA374", "#5B8DEF", "#B07CF0"];

interface Live {
  item: FallingItem;
  y: number;
  spin: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

/**
 * Canvas game: the sleigh follows the mouse (or the arrow keys) and catches falling presents.
 * The drops come from the server's seed, so the server knows the best score that was possible.
 */
export function GiftCatch({ seed, onFinish }: { seed: number; onFinish: (score: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finishRef = useRef(onFinish);
  useEffect(() => {
    finishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const schedule = giftCatchSchedule(seed);
    const flakes = Array.from({ length: 60 }, (_, i) => ({
      x: (i * 137.5) % W,
      y: (i * 91.3) % H,
      r: 1 + (i % 3),
      v: 18 + (i % 5) * 8,
    }));
    let sleighX = W / 2;
    let targetX: number | null = null;
    const keys = { left: false, right: false };
    let countdown = COUNTDOWN_MS;
    let gameMs = 0;
    let next = 0;
    let live: Live[] = [];
    let popups: Popup[] = [];
    let score = 0;
    let lives: number = GIFT_CATCH.lives;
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

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetX = ((e.clientX - rect.left) / rect.width) * W;
    };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = down;
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = down;
      else return;
      e.preventDefault();
      if (down) targetX = null;
    };
    const keyDown = onKey(true);
    const keyUp = onKey(false);
    canvas.addEventListener("pointermove", onPointer);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    const finish = () => {
      if (done) return;
      done = true;
      // Let the last frame show before handing over.
      setTimeout(() => finishRef.current(score), 600);
    };

    const update = (dt: number) => {
      const step = dt / 1000;
      for (const f of flakes) {
        f.y += f.v * step;
        if (f.y > H) f.y = -4;
      }
      popups = popups.map((p) => ({ ...p, age: p.age + dt, y: p.y - 40 * step }));
      popups = popups.filter((p) => p.age < 800);
      hurt = Math.max(0, hurt - dt);

      if (keys.left) sleighX -= KEY_SPEED * step;
      if (keys.right) sleighX += KEY_SPEED * step;
      if (targetX !== null) sleighX += (targetX - sleighX) * Math.min(1, step * 14);
      sleighX = Math.max(SLEIGH_W / 2, Math.min(W - SLEIGH_W / 2, sleighX));

      if (countdown > 0) {
        countdown -= dt;
        return;
      }
      if (done) return;
      gameMs = Math.min(GIFT_CATCH.durationMs, gameMs + dt);
      while (next < schedule.length && schedule[next]!.at <= gameMs) {
        live.push({ item: schedule[next]!, y: -ITEM_R, spin: (next % 7) - 3 });
        next += 1;
      }
      const speed = giftCatchSpeed(gameMs);
      const kept: Live[] = [];
      for (const l of live) {
        const prevY = l.y;
        l.y += speed * step;
        const crossing = prevY + ITEM_R < SLEIGH_TOP + 26 && l.y + ITEM_R >= SLEIGH_TOP;
        if (crossing && Math.abs(l.item.x - sleighX) < SLEIGH_W / 2 + ITEM_R * 0.6) {
          const pts = GIFT_CATCH.points[l.item.kind];
          if (l.item.kind === "coal") {
            lives -= 1;
            hurt = 400;
            popups.push({ x: l.item.x, y: SLEIGH_TOP, text: "Coal!", color: "#9aa4a0", age: 0 });
          } else {
            score += pts;
            const color = l.item.kind === "golden" ? "#F4C96B" : "#FFF8EA";
            popups.push({ x: l.item.x, y: SLEIGH_TOP, text: `+${pts}`, color, age: 0 });
          }
          continue;
        }
        if (l.y - ITEM_R < H) kept.push(l);
      }
      live = kept;
      if (lives <= 0 || gameMs >= GIFT_CATCH.durationMs) finish();
    };

    const draw = () => {
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0d1f3a");
      sky.addColorStop(1, "#1d3f5a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      if (hurt > 0) {
        ctx.fillStyle = `rgba(229,72,77,${(hurt / 400) * 0.35})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (const f of flakes) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Snowy ground
      ctx.fillStyle = "#eef5f8";
      ctx.beginPath();
      ctx.moveTo(0, H - 30);
      for (let x = 0; x <= W; x += 40) ctx.quadraticCurveTo(x + 20, H - 40, x + 40, H - 30);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();

      for (const l of live) drawItem(ctx, l);
      drawSleigh(ctx, sleighX);

      for (const p of popups) {
        ctx.globalAlpha = 1 - p.age / 800;
        ctx.fillStyle = p.color;
        ctx.font = "800 22px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      }

      // HUD
      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#F4C96B";
      ctx.fillText(`${score}`, 20, 36);
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFF8EA";
      const left = Math.ceil((GIFT_CATCH.durationMs - gameMs) / 1000);
      ctx.fillText(`${left}s`, W / 2, 36);
      ctx.textAlign = "right";
      ctx.fillStyle = "#E5484D";
      ctx.fillText(
        "♥".repeat(Math.max(0, lives)) + "♡".repeat(GIFT_CATCH.lives - Math.max(0, lives)),
        W - 20,
        36,
      );

      if (countdown > 0) {
        ctx.fillStyle = "rgba(13,31,58,0.55)";
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FFF8EA";
        ctx.textAlign = "center";
        ctx.font = "800 96px Georgia, serif";
        ctx.fillText(`${Math.ceil(countdown / 1000)}`, W / 2, H / 2 + 20);
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText("Move with the mouse or ← →", W / 2, H / 2 + 70);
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
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      canvas.removeEventListener("pointermove", onPointer);
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      aria-label="Gift Catch game. Move the sleigh with the mouse or the left and right arrow keys."
      className="aspect-[8/5] max-h-full w-full max-w-full cursor-none rounded-2xl outline-none"
    />
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawItem(ctx: CanvasRenderingContext2D, { item, y, spin }: Live) {
  ctx.save();
  ctx.translate(item.x, y);
  ctx.rotate((spin * Math.PI) / 60);
  const s = ITEM_R;
  if (item.kind === "coal") {
    ctx.fillStyle = "#26292b";
    ctx.beginPath();
    ctx.moveTo(-s, -2);
    ctx.lineTo(-s * 0.5, -s);
    ctx.lineTo(s * 0.6, -s * 0.8);
    ctx.lineTo(s, s * 0.1);
    ctx.lineTo(s * 0.4, s);
    ctx.lineTo(-s * 0.7, s * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(-s * 0.3, -s * 0.5, 5, 4);
    ctx.restore();
    return;
  }
  const golden = item.kind === "golden";
  if (golden) {
    ctx.shadowColor = "#F4C96B";
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = golden ? "#F4C96B" : GIFT_COLORS[item.tint % GIFT_COLORS.length]!;
  roundRect(ctx, -s, -s * 0.8, s * 2, s * 1.8, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = golden ? "#B8323C" : "#FFF8EA";
  ctx.fillRect(-3, -s * 0.8, 6, s * 1.8);
  ctx.fillRect(-s, -2, s * 2, 5);
  ctx.beginPath();
  ctx.ellipse(-6, -s * 0.85, 7, 4, -0.5, 0, Math.PI * 2);
  ctx.ellipse(6, -s * 0.85, 7, 4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSleigh(ctx: CanvasRenderingContext2D, x: number) {
  const left = x - SLEIGH_W / 2;
  // Sack of presents peeking out
  ctx.fillStyle = "#8a5a3c";
  ctx.beginPath();
  ctx.ellipse(x - 10, SLEIGH_TOP + 4, 34, 18, 0, Math.PI, 0);
  ctx.fill();
  // Body
  ctx.fillStyle = "#B8323C";
  ctx.beginPath();
  ctx.moveTo(left, SLEIGH_TOP);
  ctx.lineTo(left + SLEIGH_W - 10, SLEIGH_TOP);
  ctx.quadraticCurveTo(left + SLEIGH_W + 8, SLEIGH_TOP - 14, left + SLEIGH_W + 2, SLEIGH_TOP + 8);
  ctx.lineTo(left + SLEIGH_W - 14, SLEIGH_TOP + 34);
  ctx.lineTo(left + 10, SLEIGH_TOP + 34);
  ctx.quadraticCurveTo(left - 4, SLEIGH_TOP + 22, left, SLEIGH_TOP);
  ctx.fill();
  ctx.fillStyle = "#F4C96B";
  ctx.fillRect(left + 8, SLEIGH_TOP + 6, SLEIGH_W - 24, 4);
  // Runners
  ctx.strokeStyle = "#F4C96B";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(left + 4, SLEIGH_TOP + 44);
  ctx.lineTo(left + SLEIGH_W - 4, SLEIGH_TOP + 44);
  ctx.quadraticCurveTo(
    left + SLEIGH_W + 12,
    SLEIGH_TOP + 44,
    left + SLEIGH_W + 10,
    SLEIGH_TOP + 32,
  );
  ctx.moveTo(left + 22, SLEIGH_TOP + 34);
  ctx.lineTo(left + 22, SLEIGH_TOP + 44);
  ctx.moveTo(left + SLEIGH_W - 26, SLEIGH_TOP + 34);
  ctx.lineTo(left + SLEIGH_W - 26, SLEIGH_TOP + 44);
  ctx.stroke();
}

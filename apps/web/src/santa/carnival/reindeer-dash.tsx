"use client";

import { useEffect, useRef } from "react";
import {
  REINDEER_DASH,
  dashDistance,
  dashObstacles,
  type DashObstacle,
} from "@side-bits/santa-shared";

const W = REINDEER_DASH.width;
const H = REINDEER_DASH.height;
const GROUND = REINDEER_DASH.groundY;
const RX = 120;
const RW = 66;
const STAND_H = 62;
const DUCK_H = 34;
const JUMP_V = 900;
const GRAVITY = 2600;
const COUNTDOWN_MS = 3000;
/** Obstacles for a 15-minute run: far more than anyone will need. */
const RUN_PX = dashDistance(15 * 60_000);
/** How far up a garland's lights start. */
const GARLAND_TOP = 150;

/**
 * Canvas game: the reindeer runs on its own, getting faster. Jump the chimneys and snowmen,
 * duck under the garlands. Obstacles come from the server's seed.
 */
export function ReindeerDash({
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

    const obstacles = dashObstacles(seed, RUN_PX);
    const stars = Array.from({ length: 50 }, (_, i) => ({
      x: (i * 157.3) % W,
      y: (i * 67.1) % (GROUND - 160),
      r: 0.6 + (i % 3) * 0.5,
    }));
    let countdown = COUNTDOWN_MS;
    let runMs = 0;
    let dist = 0;
    let y = 0;
    let vy = 0;
    let duckHeld = false;
    let done = false;
    let first = 0;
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

    const jump = () => {
      if (done || countdown > 0 || y > 0) return;
      vy = JUMP_V;
      y = 0.01;
    };
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        if (down && !e.repeat) jump();
      } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
        duckHeld = down;
      } else return;
      e.preventDefault();
    };
    const keyDown = onKey(true);
    const keyUp = onKey(false);
    const onPointer = (e: PointerEvent) => {
      e.preventDefault();
      jump();
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    canvas.addEventListener("pointerdown", onPointer);

    const score = () => Math.floor(dist / REINDEER_DASH.pxPerPoint);
    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(() => finishRef.current(score()), 900);
    };

    const ducking = () => duckHeld && y === 0;

    const hits = (o: DashObstacle) => {
      const sx = RX + (o.x - dist);
      // A little forgiveness on every edge.
      const left = RX + 10;
      const right = RX + RW - 10;
      if (sx + o.w - 4 < left || sx + 4 > right) return false;
      const bottom = y;
      const top = y + (ducking() ? DUCK_H : STAND_H) - 4;
      if (o.kind === "garland") return top > o.h && bottom < GARLAND_TOP;
      return bottom < o.h - 4;
    };

    const update = (dt: number) => {
      if (countdown > 0) {
        countdown -= dt;
        return;
      }
      if (done) return;
      runMs += dt;
      dist = dashDistance(runMs);
      if (y > 0) {
        // Holding ↓ in the air drops you faster.
        vy -= GRAVITY * (duckHeld ? 2.6 : 1) * (dt / 1000);
        y += vy * (dt / 1000);
        if (y <= 0) {
          y = 0;
          vy = 0;
        }
      }
      while (first < obstacles.length && obstacles[first]!.x + obstacles[first]!.w < dist - RX) {
        first += 1;
      }
      for (let i = first; i < obstacles.length; i += 1) {
        const o = obstacles[i]!;
        if (o.x - dist > W) break;
        if (hits(o)) {
          finish();
          break;
        }
      }
    };

    const draw = () => {
      const scale = canvas.width / W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0b1a33");
      sky.addColorStop(1, "#24496a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc((s.x - dist * 0.02 + W * 10) % W, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#FFF3C9";
      ctx.beginPath();
      ctx.arc(660, 80, 34, 0, Math.PI * 2);
      ctx.fill();

      drawSkyline(ctx, dist * 0.25, 300, "#173253", 90);
      drawSkyline(ctx, dist * 0.5, 350, "#1f3f63", 60);

      // The roof we run on
      ctx.fillStyle = "#7a2e2e";
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = "#5e2222";
      const tile = 36;
      for (let x = -((dist % tile) + tile); x < W; x += tile) ctx.fillRect(x, GROUND + 24, 2, H);
      ctx.fillStyle = "#eef5f8";
      ctx.fillRect(0, GROUND - 2, W, 14);

      for (let i = first; i < obstacles.length; i += 1) {
        const o = obstacles[i]!;
        const sx = RX + (o.x - dist);
        if (sx > W) break;
        drawObstacle(ctx, o, sx, runMs);
      }
      drawReindeer(ctx, GROUND - y, ducking(), y > 0, runMs);

      ctx.font = "800 24px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#F4C96B";
      ctx.fillText(`${score()}`, 20, 36);
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255,248,234,0.75)";
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.fillText("Space / ↑ jump · hold ↓ duck", W - 20, 34);

      if (countdown > 0) {
        overlay(ctx);
        ctx.fillStyle = "#FFF8EA";
        ctx.textAlign = "center";
        ctx.font = "800 96px Georgia, serif";
        ctx.fillText(`${Math.ceil(countdown / 1000)}`, W / 2, H / 2 + 10);
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText("Space, ↑ or click to jump · hold ↓ to duck", W / 2, H / 2 + 60);
      } else if (done) {
        overlay(ctx);
        ctx.fillStyle = "#F4C96B";
        ctx.textAlign = "center";
        ctx.font = "800 56px Georgia, serif";
        ctx.fillText("Bump!", W / 2, H / 2);
      }
    };

    const tick = (now: number) => {
      // Clamp so a background tab doesn't jump the run forward.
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
      canvas.removeEventListener("pointerdown", onPointer);
    };
  }, [seed]);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={0}
      aria-label="Reindeer Dash game. Press space or the up arrow to jump, hold the down arrow to duck."
      className="aspect-[8/5] max-h-full w-full max-w-full rounded-2xl outline-none"
    />
  );
}

function overlay(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "rgba(11,26,51,0.55)";
  ctx.fillRect(0, 0, W, H);
}

/** A strip of distant rooftops that scrolls at `offset`. */
function drawSkyline(
  ctx: CanvasRenderingContext2D,
  offset: number,
  base: number,
  color: string,
  maxH: number,
) {
  const unit = 90;
  ctx.fillStyle = color;
  const start = Math.floor(offset / unit);
  for (let i = start - 1; i < start + W / unit + 2; i += 1) {
    const h = 30 + (((i * 7919) % 97) / 97) * maxH;
    const x = i * unit - offset;
    ctx.fillRect(x, base - h, unit - 6, H);
    // Little pitched roof
    ctx.beginPath();
    ctx.moveTo(x - 4, base - h);
    ctx.lineTo(x + (unit - 6) / 2, base - h - 22);
    ctx.lineTo(x + unit - 2, base - h);
    ctx.fill();
  }
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: DashObstacle, x: number, ms: number) {
  if (o.kind === "garland") {
    const top = GROUND - GARLAND_TOP;
    const bottom = GROUND - o.h;
    ctx.strokeStyle = "#2f6b3f";
    ctx.lineWidth = 5;
    // Poles and the wire
    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x, top - 8);
    ctx.moveTo(x + o.w, GROUND);
    ctx.lineTo(x + o.w, top - 8);
    ctx.stroke();
    ctx.fillStyle = "#2f6b3f";
    for (let row = 0; row < 4; row += 1) {
      const yy = top + ((bottom - top) * row) / 3;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + o.w / 2, yy + 14, x + o.w, yy);
      ctx.lineWidth = 6;
      ctx.stroke();
      const colours = ["#E5484D", "#F4C96B", "#5B8DEF", "#3FA374"];
      for (let k = 1; k < 5; k += 1) {
        const t = k / 5;
        const lx = x + o.w * t;
        const ly = yy + 14 * 2 * t * (1 - t) + 6;
        const on = (Math.floor(ms / 250) + k + row) % 2 === 0;
        ctx.fillStyle = on ? colours[(k + row) % 4]! : "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.arc(lx, ly, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }
  if (o.kind === "snowman") {
    const cx = x + o.w / 2;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(cx, GROUND - 16, 20, 0, Math.PI * 2);
    ctx.arc(cx, GROUND - 44, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#26292b";
    ctx.fillRect(cx - 10, GROUND - 62, 20, 6);
    ctx.fillRect(cx - 6, GROUND - 74, 12, 12);
    ctx.fillStyle = "#F08A24";
    ctx.beginPath();
    ctx.moveTo(cx - 2, GROUND - 44);
    ctx.lineTo(cx - 14, GROUND - 42);
    ctx.lineTo(cx - 2, GROUND - 40);
    ctx.fill();
    ctx.fillStyle = "#B8323C";
    ctx.fillRect(cx - 12, GROUND - 33, 24, 5);
    return;
  }
  // Chimneys
  ctx.fillStyle = "#9c3b32";
  ctx.fillRect(x, GROUND - o.h, o.w, o.h);
  ctx.fillStyle = "#7d2c25";
  for (let row = 0; row * 12 < o.h; row += 1) {
    const yy = GROUND - o.h + 14 + row * 12;
    if (yy >= GROUND) break;
    ctx.fillRect(x, yy, o.w, 2);
    ctx.fillRect(x + (row % 2 ? o.w / 3 : (o.w * 2) / 3), yy - 12, 2, 12);
  }
  ctx.fillStyle = "#6b241f";
  ctx.fillRect(x - 4, GROUND - o.h, o.w + 8, 8);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(x + o.w / 2, GROUND - o.h - 1, o.w / 2 + 6, 6, 0, Math.PI, 0);
  ctx.fill();
}

function drawReindeer(
  ctx: CanvasRenderingContext2D,
  feet: number,
  ducking: boolean,
  airborne: boolean,
  ms: number,
) {
  const h = ducking ? DUCK_H : STAND_H;
  const legLen = ducking ? 10 : 20;
  const bodyTop = feet - h;
  const bodyH = ducking ? 20 : 26;
  const gallop = airborne ? 0 : Math.sin(ms / 60);
  ctx.save();
  // Legs
  ctx.strokeStyle = "#5a3a22";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  const legY = feet - legLen;
  const legs = [RX + 14, RX + 24, RX + 46, RX + 56];
  legs.forEach((lx, i) => {
    const swing = (i % 2 ? 1 : -1) * gallop * 7;
    ctx.beginPath();
    ctx.moveTo(lx, legY);
    ctx.lineTo(lx + (airborne ? (i < 2 ? -8 : 8) : swing), feet);
    ctx.stroke();
  });
  // Body
  ctx.fillStyle = "#8a5a3c";
  ctx.beginPath();
  ctx.ellipse(RX + 34, legY - bodyH / 2 + 4, 34, bodyH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c9a27e";
  ctx.beginPath();
  ctx.ellipse(RX + 34, legY - 2, 22, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail
  ctx.fillStyle = "#FFF8EA";
  ctx.beginPath();
  ctx.arc(RX + 1, legY - bodyH + 8, 5, 0, Math.PI * 2);
  ctx.fill();
  // Neck and head
  const headX = RX + RW + (ducking ? 4 : 0);
  const headY = ducking ? legY - 10 : bodyTop + 10;
  ctx.strokeStyle = "#8a5a3c";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(RX + 56, legY - bodyH / 2);
  ctx.lineTo(headX - 6, headY + 4);
  ctx.stroke();
  ctx.fillStyle = "#8a5a3c";
  ctx.beginPath();
  ctx.ellipse(headX, headY, 13, 9, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Red nose
  ctx.fillStyle = "#E5484D";
  ctx.shadowColor = "#E5484D";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(headX + 12, headY + 3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#1b1b1b";
  ctx.beginPath();
  ctx.arc(headX + 2, headY - 2, 2, 0, Math.PI * 2);
  ctx.fill();
  // Antlers
  ctx.strokeStyle = "#d8b98c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(headX - 4, headY - 7);
  ctx.lineTo(headX - 12, headY - (ducking ? 14 : 22));
  ctx.moveTo(headX - 9, headY - (ducking ? 11 : 16));
  ctx.lineTo(headX - 2, headY - (ducking ? 15 : 22));
  ctx.moveTo(headX - 12, headY - (ducking ? 14 : 22));
  ctx.lineTo(headX - 20, headY - (ducking ? 15 : 24));
  ctx.stroke();
  ctx.restore();
}

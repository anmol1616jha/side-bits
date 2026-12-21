/** Ambient Christmas details. Pure CSS animation; hidden when reduced motion is requested. */

import { Snowflake } from "lucide-react";

// Fixed positions so server and client markup match. Most flakes are real snowflake shapes;
// every third one is a soft dot, which reads as snow further away.
const FLAKES = Array.from({ length: 42 }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const r = seed / 233280;
  const dot = i % 3 === 2;
  return {
    dot,
    left: `${(i * 37) % 100}%`,
    size: dot ? 3 + (i % 3) : 11 + ((i * 7) % 4) * 3,
    duration: 11 + r * 12,
    delay: -((i * 1.7) % 20),
    drift: `${Math.round((r - 0.5) * 90)}px`,
    spin: `${(i % 2 ? 1 : -1) * (120 + Math.round(r * 240))}deg`,
    opacity: 0.35 + (i % 5) * 0.12,
  };
});

export function Snowfall() {
  return (
    <div className="santa-snow" aria-hidden="true">
      {FLAKES.map((flake, i) => (
        <span
          key={i}
          className={flake.dot ? "santa-flake santa-flake-dot" : "santa-flake"}
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            ["--drift" as string]: flake.drift,
            ["--spin" as string]: flake.spin,
          }}
        >
          {!flake.dot && <Snowflake size={flake.size} strokeWidth={2} />}
        </span>
      ))}
    </div>
  );
}

/** Santa's sleigh and two reindeer, drawn facing left (the way they fly across the sky). */
export function Sleigh({ className = "" }: { className?: string }) {
  const reindeer = (x: number) => (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx="22" cy="20" rx="11" ry="5" />
      <path d="M14 18 L10 11 L5.5 9.5 L4 11.5 L8 13.5 L12 21 Z" />
      <path
        d="M8.5 10 L7.5 4.5 M7.9 7 L5.2 5.2 M9 10 L11 4.8 M10.2 7.2 L13 5.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M15 23.5 L10.5 29.5 M18.5 24.5 L17 31 M28 23.5 L31.5 29.5 M31.5 21.5 L37 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M32.5 17.5 L35.5 15.5 L34.5 19 Z" />
    </g>
  );
  return (
    <svg viewBox="0 0 126 38" className={className} fill="currentColor" aria-hidden="true">
      {reindeer(0)}
      {reindeer(37)}
      <circle cx="5" cy="11.5" r="1.4" fill="#ff5a5f" />
      <path
        d="M31 19 L39 19 M68 19 L86 22"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
        opacity="0.8"
      />
      <path
        d="M80 35 Q75.5 35 76.5 31 M80 35 L119 35 Q124.5 35 123.5 29"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M86 31 L86 23 Q86 19 90 19 L97 23 L111 23 L113 17 Q115 13.5 119 15.5 L118 31 Z" />
      <path d="M90 31 L90 35 M114 31 L114 35" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="111" cy="15" r="5.5" fill="#c9952f" />
      <ellipse cx="102" cy="19.5" rx="4.2" ry="5" fill="#d8323f" />
      <circle cx="102" cy="13" r="3" />
      <path d="M98.5 11.5 L105.5 11.5 L107.5 5.5 Z" fill="#d8323f" />
      <circle cx="107.6" cy="5.4" r="1.3" />
    </svg>
  );
}

/** A sleigh crossing the sky behind the page now and then, with a trail of sparkle. */
export function SkySleigh() {
  return (
    <div className="santa-sky-sleigh" aria-hidden="true">
      <Sleigh className="h-9 w-auto text-[#fff3dc]" />
      <span className="santa-sleigh-trail" />
    </div>
  );
}

const BULB_COLORS = ["#F4C96B", "#E5484D", "#5FD39A", "#7FB2FF", "#FF9FD0"];

export function StringLights({
  count = 28,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <svg
        className="absolute inset-x-0 top-0 h-4 w-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 10"
      >
        <path
          d="M0 2 Q 2.5 8 5 2 T 10 2 T 15 2 T 20 2 T 25 2 T 30 2 T 35 2 T 40 2 T 45 2 T 50 2 T 55 2 T 60 2 T 65 2 T 70 2 T 75 2 T 80 2 T 85 2 T 90 2 T 95 2 T 100 2"
          fill="none"
          stroke="#2a4a3f"
          strokeWidth="0.6"
        />
      </svg>
      <div className="santa-lights px-[1%] pt-2">
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className="santa-bulb"
            style={{
              background: BULB_COLORS[i % BULB_COLORS.length],
              color: BULB_COLORS[i % BULB_COLORS.length],
              animationDelay: `${(i % 7) * 0.35}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

type Slot = { kind: "star" | "bulb"; x: number; y: number; color: string };

const LIGHT_COLORS = ["#FF5A64", "#F4C96B", "#7FB2FF", "#FF9FD0", "#7DE3A8"];

/** Points along a quadratic curve: a garland swag hanging across the tree. */
function garland(
  [x0, y0]: [number, number],
  [cx, cy]: [number, number],
  [x1, y1]: [number, number],
  count: number,
): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  });
}

const GARLANDS: [[number, number], [number, number], [number, number], number][] = [
  [[80, 72], [102, 92], [122, 66], 4],
  [[60, 114], [100, 140], [142, 108], 6],
  [[42, 152], [100, 180], [160, 146], 7],
  [[26, 188], [100, 214], [176, 184], 9],
];
const STARS: [number, number][] = [
  [100, 50],
  [92, 62],
  [86, 100],
  [116, 98],
  [80, 128],
  [120, 124],
  [60, 140],
  [140, 136],
  [96, 158],
  [70, 172],
  [130, 168],
  [44, 186],
  [158, 180],
  [100, 192],
];

// 40 lights, lit from the top of the tree down.
const SLOTS: Slot[] = [
  ...GARLANDS.flatMap(([a, c, b, n]) => garland(a, c, b, n)).map(([x, y], i): Slot => ({
    kind: "bulb",
    x,
    y,
    color: LIGHT_COLORS[i % LIGHT_COLORS.length]!,
  })),
  ...STARS.map(([x, y]): Slot => ({ kind: "star", x, y, color: "#FFE08A" })),
].sort((a, b) => a.y - b.y);

function starPath(x: number, y: number, r: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    return `${(x + radius * Math.cos(angle)).toFixed(1)} ${(y + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join(" L")} Z`;
}

/**
 * The company tree: stars and strings of lights that switch on, from the top down, as profiles are
 * finished. Counts only: it never says whose light is whose.
 */
export function CompanyTree({
  total,
  lit,
  size = 260,
  label,
}: {
  total: number;
  lit: number;
  size?: number;
  label: string;
}) {
  // The tree is fully lit when everyone is done; each profile switches on its share of lights.
  const on = total > 0 ? Math.round((Math.min(lit, total) / total) * SLOTS.length) : 0;
  return (
    <svg
      viewBox="0 0 200 230"
      width={size}
      height={(size * 230) / 200}
      role="img"
      aria-label={`${label}: ${lit} of ${total} lights on`}
    >
      <path
        d="M100 6 L106 20 L121 20 L109 29 L114 44 L100 35 L86 44 L91 29 L79 20 L94 20 Z"
        fill="#F4C96B"
        className="santa-glow"
      />
      <path
        d="M100 30 L150 100 L128 100 L170 160 L140 160 L185 205 L15 205 L60 160 L30 160 L72 100 L50 100 Z"
        fill="#2E7D5B"
      />
      <path d="M100 30 L150 100 L128 100 L170 160 L140 160 L185 205 L100 205 Z" fill="#256B4D" />
      {GARLANDS.map(([[x0, y0], [cx, cy], [x1, y1]], i) => (
        <path
          key={i}
          d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`}
          fill="none"
          stroke="#16402e"
          strokeWidth="1.2"
        />
      ))}
      <rect x="88" y="205" width="24" height="18" rx="3" fill="#8A5A2B" />
      {SLOTS.map((slot, i) => {
        const isOn = i < on;
        const delay = { animationDelay: `${(i % 7) * 0.37}s` };
        if (slot.kind === "star") {
          return (
            <path
              key={i}
              d={starPath(slot.x, slot.y, isOn ? 6.5 : 5)}
              fill={isOn ? slot.color : "#1d4f39"}
              stroke={isOn ? "#fff6d6" : "#3c7a5c"}
              strokeWidth={0.8}
              className={isOn ? "santa-tree-star" : undefined}
              style={isOn ? delay : undefined}
            />
          );
        }
        return (
          <g key={i}>
            <rect
              x={slot.x - 1.6}
              y={slot.y - 5}
              width={3.2}
              height={2.6}
              rx={0.6}
              fill="#5b5b52"
            />
            <ellipse
              cx={slot.x}
              cy={slot.y + 1}
              rx={isOn ? 3.2 : 2.7}
              ry={isOn ? 4.4 : 3.8}
              fill={isOn ? slot.color : "#2c3b34"}
              className={isOn ? "santa-tree-bulb" : undefined}
              style={isOn ? { ...delay, color: slot.color } : undefined}
            />
          </g>
        );
      })}
    </svg>
  );
}

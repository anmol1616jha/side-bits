import type { ReactNode } from "react";
import { AVATAR_COUNT } from "@side-bits/santa-shared";

/**
 * The 50 preset avatars: 10 festive characters × 5 colourways.
 * Avatar id = character × 5 + colourway, so the picker reads as rows of one character.
 */

const CHARACTERS = [
  "Santa",
  "Elf",
  "Snowman",
  "Reindeer",
  "Penguin",
  "Gingerbread",
  "Polar bear",
  "Fox",
  "Owl",
  "Christmas tree",
] as const;

const COLOURWAYS = [
  { bg: "#F4C96B", accent: "#B8323C", trim: "#FFF8EA" },
  { bg: "#EAF4F0", accent: "#2E7D5B", trim: "#F4C96B" },
  { bg: "#F7D6D0", accent: "#8F1D2C", trim: "#FFF8EA" },
  { bg: "#CFE3F2", accent: "#3D5BA9", trim: "#FFFFFF" },
  { bg: "#E6DDF4", accent: "#6B4BA1", trim: "#F4C96B" },
] as const;

type Colourway = (typeof COLOURWAYS)[number];

const INK = "#2A1F1A";
const SKIN = "#F5CBA7";
const CHEEK = "#F28B82";

function Eyes({ y = 52, gap = 9, r = 2.6 }: { y?: number; gap?: number; r?: number }) {
  return (
    <g fill={INK}>
      <circle cx={50 - gap} cy={y} r={r} />
      <circle cx={50 + gap} cy={y} r={r} />
    </g>
  );
}

function Smile({ y = 60, w = 7 }: { y?: number; w?: number }) {
  return (
    <path
      d={`M${50 - w} ${y} Q50 ${y + w * 0.9} ${50 + w} ${y}`}
      fill="none"
      stroke={INK}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  );
}

function Cheeks({ y = 58, gap = 15 }: { y?: number; gap?: number }) {
  return (
    <g fill={CHEEK} opacity="0.55">
      <circle cx={50 - gap} cy={y} r="4" />
      <circle cx={50 + gap} cy={y} r="4" />
    </g>
  );
}

function Scarf({ c }: { c: Colourway }) {
  return (
    <g>
      <path d="M26 74 Q50 84 74 74 L74 82 Q50 92 26 82 Z" fill={c.accent} />
      <rect x="58" y="80" width="9" height="16" rx="2" fill={c.accent} />
      <path
        d="M30 77 L30 83 M40 80 L40 86 M50 81 L50 87"
        stroke={c.trim}
        strokeWidth="2"
        opacity="0.8"
      />
    </g>
  );
}

const DRAW: Record<(typeof CHARACTERS)[number], (c: Colourway) => ReactNode> = {
  Santa: (c) => (
    <>
      <circle cx="50" cy="55" r="22" fill={SKIN} />
      <path d="M26 58 Q28 88 50 90 Q72 88 74 58 Q62 70 50 66 Q38 70 26 58 Z" fill="#FFFFFF" />
      <path
        d="M40 66 Q50 61 60 66"
        fill="none"
        stroke="#E8E8E8"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M27 44 Q36 14 64 18 Q78 22 80 40 L27 44 Z" fill={c.accent} />
      <rect x="25" y="39" width="52" height="9" rx="4.5" fill="#FFFFFF" />
      <circle cx="80" cy="40" r="6" fill="#FFFFFF" />
      <Eyes y={54} />
      <Cheeks y={60} gap={14} />
      <circle cx="50" cy="60" r="3.2" fill={CHEEK} />
    </>
  ),
  Elf: (c) => (
    <>
      <path d="M26 55 L14 44 L28 62 Z" fill={SKIN} />
      <path d="M74 55 L86 44 L72 62 Z" fill={SKIN} />
      <circle cx="50" cy="58" r="22" fill={SKIN} />
      <path d="M28 46 Q40 8 74 18 Q62 28 72 46 Z" fill={c.accent} />
      <circle cx="75" cy="17" r="5" fill={c.trim} />
      <path d="M27 44 L73 44 L73 49 L27 49 Z" fill={c.trim} />
      <g fill={c.accent}>
        <path d="M27 44 l5 6 l5 -6 Z" />
        <path d="M41 44 l5 6 l5 -6 Z" />
        <path d="M55 44 l5 6 l5 -6 Z" />
      </g>
      <Eyes y={58} />
      <Cheeks y={64} />
      <Smile y={66} w={6} />
    </>
  ),
  Snowman: (c) => (
    <>
      <circle cx="50" cy="56" r="24" fill="#FFFFFF" stroke="#DDE7EE" strokeWidth="1.5" />
      <rect x="32" y="16" width="36" height="22" rx="3" fill="#2B2B33" />
      <rect x="24" y="35" width="52" height="7" rx="3.5" fill="#2B2B33" />
      <rect x="32" y="29" width="36" height="5" fill={c.accent} />
      <Eyes y={52} r={3} />
      <path d="M50 57 L66 61 L50 62 Z" fill="#F28C28" />
      <g fill={INK}>
        <circle cx="40" cy="68" r="1.8" />
        <circle cx="45" cy="70.5" r="1.8" />
        <circle cx="50" cy="71.5" r="1.8" />
        <circle cx="55" cy="70.5" r="1.8" />
        <circle cx="60" cy="68" r="1.8" />
      </g>
      <Scarf c={c} />
    </>
  ),
  Reindeer: (c) => (
    <>
      <g stroke="#8A5A2B" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M36 36 L28 16 M31 24 L20 20 M29 19 L32 9" />
        <path d="M64 36 L72 16 M69 24 L80 20 M71 19 L68 9" />
      </g>
      <ellipse cx="28" cy="44" rx="8" ry="5" fill="#A86B3C" transform="rotate(-25 28 44)" />
      <ellipse cx="72" cy="44" rx="8" ry="5" fill="#A86B3C" transform="rotate(25 72 44)" />
      <ellipse cx="50" cy="56" rx="21" ry="24" fill="#A86B3C" />
      <ellipse cx="50" cy="68" rx="13" ry="10" fill="#D9A777" />
      <Eyes y={52} gap={8} />
      <circle cx="50" cy="64" r="6" fill="#D7263D" />
      <circle cx="48" cy="62" r="1.6" fill="#FFFFFF" opacity="0.8" />
      <path
        d="M30 80 Q50 90 70 80"
        stroke={c.accent}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="50" cy="86" r="4" fill={c.trim} stroke="#C9952F" strokeWidth="1.5" />
    </>
  ),
  Penguin: (c) => (
    <>
      <ellipse cx="50" cy="58" rx="25" ry="26" fill="#25303B" />
      <path d="M50 42 Q34 44 33 60 Q34 78 50 80 Q66 78 67 60 Q66 44 50 42 Z" fill="#FFFFFF" />
      <path d="M26 40 Q50 8 74 40 Z" fill={c.accent} />
      <rect x="24" y="37" width="52" height="8" rx="4" fill={c.trim} />
      <circle cx="50" cy="13" r="6" fill={c.trim} />
      <Eyes y={55} gap={8} />
      <path d="M44 61 L56 61 L50 68 Z" fill="#F2A33A" />
      <Cheeks y={63} gap={13} />
    </>
  ),
  Gingerbread: (c) => (
    <>
      <circle cx="32" cy="34" r="8" fill="#B5743B" />
      <circle cx="68" cy="34" r="8" fill="#B5743B" />
      <circle cx="50" cy="55" r="25" fill="#B5743B" />
      <g fill="#FFFFFF">
        <circle cx="41" cy="51" r="3.2" />
        <circle cx="59" cy="51" r="3.2" />
      </g>
      <g fill={INK}>
        <circle cx="41" cy="51" r="1.6" />
        <circle cx="59" cy="51" r="1.6" />
      </g>
      <path
        d="M40 62 Q50 71 60 62"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g fill={c.accent}>
        <circle cx="34" cy="60" r="3.2" />
        <circle cx="66" cy="60" r="3.2" />
      </g>
      <path d="M38 80 L50 74 L62 80 L50 86 Z" fill={c.accent} />
      <circle cx="50" cy="80" r="2.4" fill={c.trim} />
    </>
  ),
  "Polar bear": (c) => (
    <>
      <circle cx="30" cy="36" r="9" fill="#FFFFFF" stroke="#DDE7EE" strokeWidth="1.5" />
      <circle cx="70" cy="36" r="9" fill="#FFFFFF" stroke="#DDE7EE" strokeWidth="1.5" />
      <circle cx="30" cy="36" r="4.5" fill="#F3D9DC" />
      <circle cx="70" cy="36" r="4.5" fill="#F3D9DC" />
      <circle cx="50" cy="55" r="24" fill="#FFFFFF" stroke="#DDE7EE" strokeWidth="1.5" />
      <ellipse cx="50" cy="63" rx="11" ry="8" fill="#F1F4F6" />
      <Eyes y={52} gap={9} />
      <ellipse cx="50" cy="60" rx="4.5" ry="3.2" fill={INK} />
      <path
        d="M50 63 L50 66 M46 67 Q50 70 54 67"
        stroke={INK}
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      <Scarf c={c} />
    </>
  ),
  Fox: (c) => (
    <>
      <path d="M24 46 L26 16 L44 34 Z" fill="#E9782F" />
      <path d="M76 46 L74 16 L56 34 Z" fill="#E9782F" />
      <path d="M29 38 L30 24 L39 33 Z" fill="#3B2A22" />
      <path d="M71 38 L70 24 L61 33 Z" fill="#3B2A22" />
      <path d="M22 44 Q50 26 78 44 Q76 74 50 84 Q24 74 22 44 Z" fill="#E9782F" />
      <path d="M30 58 Q42 60 50 84 Q58 60 70 58 Q64 74 50 84 Q36 74 30 58 Z" fill="#FFF8EA" />
      <Eyes y={52} gap={10} />
      <circle cx="50" cy="73" r="3.6" fill={INK} />
      <path
        d="M28 82 Q50 94 72 82"
        stroke={c.accent}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  Owl: (c) => (
    <>
      <path d="M28 34 L24 18 L38 28 Z" fill="#7A5236" />
      <path d="M72 34 L76 18 L62 28 Z" fill="#7A5236" />
      <ellipse cx="50" cy="56" rx="26" ry="28" fill="#9A6B47" />
      <ellipse cx="50" cy="66" rx="15" ry="15" fill="#E7CBA5" />
      <circle cx="39" cy="48" r="10" fill="#FFFFFF" />
      <circle cx="61" cy="48" r="10" fill="#FFFFFF" />
      <circle cx="39" cy="48" r="5" fill={INK} />
      <circle cx="61" cy="48" r="5" fill={INK} />
      <circle cx="40.5" cy="46.5" r="1.5" fill="#FFFFFF" />
      <circle cx="62.5" cy="46.5" r="1.5" fill="#FFFFFF" />
      <path d="M46 56 L54 56 L50 63 Z" fill="#F2A33A" />
      <g stroke="#B88A62" strokeWidth="1.6" fill="none">
        <path d="M43 68 q2 2 4 0 M53 68 q2 2 4 0 M48 74 q2 2 4 0" />
      </g>
      <path
        d="M26 30 Q50 14 74 30"
        stroke={c.accent}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="50" cy="20" r="4" fill={c.trim} />
    </>
  ),
  "Christmas tree": (c) => (
    <>
      <path
        d="M50 14 L54 22 L63 22 L56 28 L59 36 L50 31 L41 36 L44 28 L37 22 L46 22 Z"
        fill="#F4C96B"
      />
      <path d="M50 26 L80 80 L20 80 Z" fill="#2E7D5B" />
      <path d="M50 26 L66 54 Q50 60 34 54 Z" fill="#3A9A70" />
      <rect x="44" y="80" width="12" height="9" rx="2" fill="#8A5A2B" />
      <Eyes y={58} gap={8} />
      <Smile y={65} w={6} />
      <g>
        <circle cx="32" cy="74" r="3.6" fill={c.accent} />
        <circle cx="68" cy="72" r="3.6" fill={c.trim} stroke="#C9952F" strokeWidth="1" />
        <circle cx="58" cy="44" r="3" fill={c.accent} />
        <circle cx="42" cy="46" r="3" fill={c.trim} stroke="#C9952F" strokeWidth="1" />
      </g>
    </>
  ),
};

export function avatarLabel(id: number): string {
  const character = CHARACTERS[Math.floor(id / COLOURWAYS.length)] ?? "Festive friend";
  return `${character}, style ${(id % COLOURWAYS.length) + 1}`;
}

export const AVATAR_IDS = Array.from({ length: AVATAR_COUNT }, (_, i) => i);

export function Avatar({
  id,
  size = 56,
  className,
  label,
}: {
  id: number | null;
  size?: number;
  className?: string;
  /** Accessible name; omit when the avatar sits next to the person's name (decorative). */
  label?: string;
}) {
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  if (id === null || id < 0 || id >= AVATAR_COUNT) {
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} className={className} {...a11y}>
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="#EAF4F0"
          stroke="#F4C96B"
          strokeWidth="3"
          strokeDasharray="6 6"
        />
        <path
          d="M50 30 a10 10 0 1 1 -0.1 0 M30 76 q20 -26 40 0"
          fill="none"
          stroke="#6D756F"
          strokeWidth="4"
        />
      </svg>
    );
  }
  const colourway = COLOURWAYS[id % COLOURWAYS.length]!;
  const character = CHARACTERS[Math.floor(id / COLOURWAYS.length)]!;
  const clipId = `santa-avatar-clip-${id}`;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} {...a11y}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill={colourway.bg} />
      <g clipPath={`url(#${clipId})`}>
        <g fill="#FFFFFF" opacity="0.55">
          <circle cx="14" cy="22" r="1.6" />
          <circle cx="86" cy="30" r="1.4" />
          <circle cx="18" cy="70" r="1.2" />
          <circle cx="84" cy="74" r="1.6" />
        </g>
        {DRAW[character](colourway)}
      </g>
      <circle
        cx="50"
        cy="50"
        r="48"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="3"
      />
    </svg>
  );
}

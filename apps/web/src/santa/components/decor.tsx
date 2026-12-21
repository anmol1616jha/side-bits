import { Sleigh } from "./ambient";

/** Hand-drawn Christmas decorations. All decorative: hidden from screen readers. */

interface Sized {
  size?: number;
  className?: string;
}

export function Holly({ size = 72, className = "" }: Sized) {
  const leaf =
    "M0 10 Q4 2 9 7 Q12 0 17 5 Q21 0 25 6 Q30 2 34 10 Q30 18 25 14 Q21 20 17 15 Q12 20 9 13 Q4 18 0 10 Z";
  return (
    <svg viewBox="0 0 80 48" width={size} className={className} aria-hidden="true">
      <g transform="translate(4 18) rotate(-18)">
        <path d={leaf} fill="#1f6b45" stroke="#124a2f" strokeWidth="1" />
        <path d="M2 10 H32" stroke="#124a2f" strokeWidth="0.9" />
      </g>
      <g transform="translate(40 8) rotate(16)">
        <path d={leaf} fill="#2a8456" stroke="#124a2f" strokeWidth="1" />
        <path d="M2 10 H32" stroke="#124a2f" strokeWidth="0.9" />
      </g>
      <circle cx="38" cy="26" r="5.5" fill="#d42a3a" />
      <circle cx="46" cy="30" r="5" fill="#b8202f" />
      <circle cx="35" cy="34" r="4.6" fill="#e0384a" />
      <circle cx="36.5" cy="24.5" r="1.4" fill="#fff" opacity="0.7" />
      <circle cx="44.5" cy="28.5" r="1.2" fill="#fff" opacity="0.6" />
    </svg>
  );
}

export function CandyCane({ size = 90, className = "" }: Sized) {
  const path = "M14 96 V28 a16 16 0 0 1 32 0 v8";
  return (
    <svg
      viewBox="0 0 60 100"
      width={(size * 60) / 100}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <path d={path} fill="none" stroke="#fff8f2" strokeWidth="11" strokeLinecap="round" />
      <path
        d={path}
        fill="none"
        stroke="#d42a3a"
        strokeWidth="11"
        strokeDasharray="7 7"
        strokeLinecap="butt"
      />
      <path
        d="M11 92 V28 a19 19 0 0 1 8 -15"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const BAUBLE_COLORS = {
  red: ["#ff6b74", "#c21f30", "#7a0e1b"],
  gold: ["#ffe7a6", "#e6b445", "#9a6a12"],
  green: ["#7fd6a2", "#238a57", "#0f4a2c"],
  blue: ["#a9c8ff", "#3b6fd1", "#1b3a7a"],
} as const;

export function Bauble({
  size = 40,
  color = "red",
  string = 0,
  className = "",
}: Sized & { color?: keyof typeof BAUBLE_COLORS; string?: number }) {
  const [light, mid, dark] = BAUBLE_COLORS[color];
  const id = `bauble-${color}`;
  const h = 52 + string;
  return (
    <svg
      viewBox={`0 0 40 ${h}`}
      width={size}
      height={(size * h) / 40}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id} cx="35%" cy="35%" r="70%">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      </defs>
      <line x1="20" y1="0" x2="20" y2={string + 6} stroke="#f4c96b" strokeWidth="1" />
      <rect x="15" y={string + 5} width="10" height="7" rx="1.5" fill="#d9a63c" />
      <circle cx="20" cy={string + 31} r="19" fill={`url(#${id})`} />
      <path
        d={`M4 ${string + 29} Q20 ${string + 37} 36 ${string + 29}`}
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="1.6"
        fill="none"
      />
      <ellipse cx="13" cy={string + 23} rx="4" ry="6" fill="#fff" opacity="0.35" />
    </svg>
  );
}

export function Gingerbread({ size = 70, className = "" }: Sized) {
  return (
    <svg viewBox="0 0 60 72" width={size} className={className} aria-hidden="true">
      <path
        d="M30 4 a11 11 0 0 1 8 18.6 h8 a6 6 0 0 1 0 12 h-8 v8 l8 16 a6 6 0 0 1 -10.6 5.6 L30 58 l-5.4 10.2 A6 6 0 0 1 14 62.6 l8 -16 v-8 h-8 a6 6 0 0 1 0 -12 h8 A11 11 0 0 1 30 4 Z"
        fill="#c27a3c"
        stroke="#8a4f1f"
        strokeWidth="1.2"
      />
      <circle cx="26" cy="13" r="1.8" fill="#3a1f0d" />
      <circle cx="34" cy="13" r="1.8" fill="#3a1f0d" />
      <path d="M25 18 Q30 22 35 18" stroke="#fff" strokeWidth="1.6" fill="none" />
      <path
        d="M10 28 q2 -2 4 0 t4 0 M42 28 q2 -2 4 0 t4 0"
        stroke="#fff"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="30" cy="30" r="2.4" fill="#d42a3a" />
      <circle cx="30" cy="38" r="2.4" fill="#2a8456" />
      <path d="M26 24 l4 3 l4 -3" stroke="#fff" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function Stocking({ size = 60, className = "" }: Sized) {
  return (
    <svg viewBox="0 0 50 70" width={size} className={className} aria-hidden="true">
      <path
        d="M10 12 h24 v28 l11 11 a9 9 0 0 1 -12.7 12.7 L12 44 a8 8 0 0 1 -2 -5 Z"
        fill="#c21f30"
        stroke="#7a0e1b"
        strokeWidth="1.2"
      />
      <path
        d="M33 54 a9 9 0 0 0 -0.7 9.7 l0.4 0.4 a9 9 0 0 0 12 -12.7 l-1.2 -1.2 Z"
        fill="#fff8f2"
      />
      <rect x="7" y="4" width="30" height="11" rx="5" fill="#fff8f2" />
      <path d="M14 24 l4 4 l-4 4 l-4 -4 Z M24 32 l3 3 l-3 3 l-3 -3 Z" fill="#f4c96b" />
    </svg>
  );
}

/** Moon with a sleigh flying past now and then. */
export function MoonAndSleigh({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none ${className}`} aria-hidden="true">
      <div className="santa-moon" />
      <div className="santa-sleigh">
        <span className="santa-sleigh-trail" />
        <Sleigh className="h-10 w-auto text-[#fff3dc]" />
      </div>
    </div>
  );
}

/** Soft snowy hills along the bottom of the screen, behind everything. */
export function SnowyGround() {
  return (
    <svg
      className="santa-ground"
      viewBox="0 0 1440 120"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 70 C180 30 340 40 520 66 S880 96 1060 60 S1320 30 1440 52 V120 H0 Z"
        fill="#fff6f0"
        opacity="0.1"
      />
      <path
        d="M0 92 C220 66 420 74 640 94 S1040 116 1240 88 S1400 76 1440 82 V120 H0 Z"
        fill="#fff6f0"
        opacity="0.16"
      />
    </svg>
  );
}

const FLAG_COLORS = ["#c21f30", "#1f6b45", "#e6b445", "#fff8f2"];
const FLAG_TEXT = ["#fff8f2", "#fff8f2", "#4a0a17", "#c21f30"];

/** A string of pennant flags, one letter on each, hanging in a gentle swag. */
export function Bunting({ text, className = "" }: { text: string; className?: string }) {
  const letters = Array.from(text.toUpperCase());
  const step = 34;
  const width = letters.length * step + 30;
  const sag = 12;
  const yAt = (x: number) => 6 + sag * Math.sin((Math.PI * x) / width);
  return (
    <svg
      viewBox={`0 0 ${width} 64`}
      width={width * 1.2}
      className={className}
      role="img"
      aria-label={text}
    >
      <path
        d={`M0 6 Q${width / 2} ${6 + sag * 2} ${width} 6`}
        fill="none"
        stroke="#e6b445"
        strokeWidth="1.5"
      />
      {letters.map((letter, i) => {
        const x = 15 + i * step + step / 2;
        const y = yAt(x);
        const tilt = ((x - width / 2) / width) * -14;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${tilt.toFixed(1)})`}>
            <g className="santa-flag" style={{ animationDelay: `${(i % 5) * 0.3}s` }}>
              <path
                d="M-15 0 H15 L0 40 Z"
                fill={FLAG_COLORS[i % FLAG_COLORS.length]}
                stroke="rgb(0 0 0 / 0.25)"
                strokeWidth="0.8"
              />
              <text
                y="19"
                textAnchor="middle"
                fontSize="16"
                fontWeight="800"
                fontFamily="var(--font-santa-display), Georgia, serif"
                fill={FLAG_TEXT[i % FLAG_TEXT.length]}
                aria-hidden="true"
              >
                {letter}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

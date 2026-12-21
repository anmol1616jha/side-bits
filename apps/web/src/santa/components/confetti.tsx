"use client";

import { useEffect, useState } from "react";

const COLORS = ["#F4C96B", "#E5484D", "#5FD39A", "#7FB2FF", "#FFF8EA", "#FF9FD0"];

/** A short burst of confetti whenever `burst` changes to a new number. Purely decorative. */
export function Confetti({ burst }: { burst: number }) {
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    if (!burst) return;
    const show = setTimeout(() => setActive(burst), 0);
    const hide = setTimeout(() => setActive(null), 2200);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [burst]);
  if (active === null) return null;
  return (
    <div className="santa-confetti" aria-hidden="true" key={active}>
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${((i * 37.31) % 100).toFixed(2)}%`,
            background: COLORS[i % COLORS.length],
            animationDelay: `${(i * 53) % 700}ms`,
            animationDuration: `${1.5 + ((i * 7) % 10) / 10}s`,
            ["--dx" as string]: `${((i * 37) % 160) - 80}px`,
            ["--spin" as string]: `${360 + ((i * 97) % 540)}deg`,
          }}
        />
      ))}
    </div>
  );
}

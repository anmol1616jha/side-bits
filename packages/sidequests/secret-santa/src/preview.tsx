/** Card illustration. Decorative: the card's title and description carry the meaning. */
export function SecretSantaPreview() {
  return (
    <svg viewBox="0 0 320 180" aria-hidden="true" focusable="false" className="h-full w-full">
      <path
        d="M160 18 L165 30 L178 30 L168 38 L172 51 L160 43 L148 51 L152 38 L142 30 L155 30 Z"
        className="fill-yellow"
      />
      <path
        d="M160 40 L196 92 L180 92 L210 136 L110 136 L140 92 L124 92 Z"
        className="fill-accent"
      />
      <circle cx="150" cy="80" r="4" className="fill-surface" />
      <circle cx="172" cy="104" r="4" className="fill-yellow" />
      <circle cx="140" cy="120" r="4" className="fill-surface" />
      <rect x="152" y="136" width="16" height="12" className="fill-text-muted" />
      <rect
        x="86"
        y="128"
        width="44"
        height="34"
        rx="4"
        className="fill-surface stroke-border"
        strokeWidth="3"
      />
      <rect x="104" y="128" width="8" height="34" className="fill-accent" />
      <rect x="196" y="120" width="40" height="42" rx="4" className="fill-yellow" />
      <rect x="212" y="120" width="8" height="42" className="fill-surface" />
      <rect
        x="140"
        y="146"
        width="40"
        height="18"
        rx="3"
        className="fill-surface stroke-accent"
        strokeWidth="3"
      />
    </svg>
  );
}

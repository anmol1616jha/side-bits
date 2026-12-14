/** Card illustration. Decorative: private projects are never listed, but the registry requires one. */
export function HiddenNotesPreview() {
  return (
    <svg viewBox="0 0 320 180" aria-hidden="true" focusable="false" className="h-full w-full">
      <rect
        x="100"
        y="36"
        width="120"
        height="108"
        rx="8"
        strokeWidth="3"
        className="fill-surface stroke-border"
      />
      <path
        d="M120 66 h80 M120 84 h64 M120 102 h72"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-text-muted"
      />
      <rect x="196" y="112" width="40" height="32" rx="5" className="fill-accent" />
      <path
        d="M204 112 v-8 a12 12 0 0 1 24 0 v8"
        fill="none"
        strokeWidth="4"
        className="stroke-accent"
      />
    </svg>
  );
}

"use client";

import { useFullscreen } from "../lib/use-fullscreen";

/** Full screen for the reveal: covers the lineup and the stage alike. */
export function FullscreenButton() {
  const [on, toggle] = useFullscreen();
  return (
    <button
      type="button"
      className="santa-btn santa-btn-ghost santa-btn-small"
      onClick={toggle}
      title="Full screen covers the lineup and the stage; Esc leaves it"
    >
      {on ? "↙ Exit full screen" : "⛶ Full screen"}
    </button>
  );
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

const TRACK = "/santa/jingle-bells.mp3";

interface Music {
  playing: boolean;
  play: () => void;
  toggle: () => void;
  /** Hides the floating button, e.g. while the curtain is still closed. */
  setButtonHidden: (hidden: boolean) => void;
}

const MusicContext = createContext<Music | null>(null);

/**
 * One looping Jingle Bells for all Santa pages. It lives in the Santa layout, so it keeps playing
 * while people move between pages, and stops when they leave /santa. Browsers only allow sound
 * after a click, so it starts from the curtain or the music button, never on its own.
 */
export function MusicProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buttonHidden, setButtonHidden] = useState(false);

  const element = useCallback(() => {
    if (!audio.current) {
      const a = new Audio(TRACK);
      a.loop = true;
      a.volume = 0.35;
      a.addEventListener("play", () => setPlaying(true));
      a.addEventListener("pause", () => setPlaying(false));
      audio.current = a;
    }
    return audio.current;
  }, []);

  const play = useCallback(() => {
    element()
      .play()
      .catch(() => setPlaying(false));
  }, [element]);

  const toggle = useCallback(() => {
    const a = element();
    if (a.paused) play();
    else a.pause();
  }, [element, play]);

  useEffect(
    () => () => {
      audio.current?.pause();
      audio.current = null;
    },
    [],
  );

  const value = useMemo(
    () => ({ playing, play, toggle, setButtonHidden }),
    [playing, play, toggle],
  );

  return (
    <MusicContext.Provider value={value}>
      {children}
      {!buttonHidden && <MusicButton playing={playing} onToggle={toggle} />}
    </MusicContext.Provider>
  );
}

export function useMusic(): Music {
  const music = useContext(MusicContext);
  if (!music) throw new Error("useMusic must be used inside MusicProvider");
  return music;
}

function MusicButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={playing}
      aria-label={playing ? "Stop the music" : "Play Jingle Bells"}
      title={playing ? "Stop the music" : "Play Jingle Bells"}
      className="santa-music"
      data-playing={playing}
    >
      <span className="santa-music-bell" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="26" height="26">
          <path
            d="M16 4c-1.1 0-2 .9-2 2v.6C10.6 7.5 8.5 10.5 8.5 14v5.5L6 23h20l-2.5-3.5V14c0-3.5-2.1-6.5-5.5-7.4V6c0-1.1-.9-2-2-2z"
            fill="#F4C96B"
            stroke="#8a5a12"
            strokeWidth="1.2"
          />
          <circle cx="16" cy="25.5" r="2.6" fill="#c9952f" />
          <path d="M10 21h12" stroke="#B8323C" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      <span className="santa-music-label">{playing ? "Stop music" : "Play music"}</span>
      {playing && (
        <span className="santa-music-notes" aria-hidden="true">
          <span>♪</span>
          <span>♫</span>
          <span>♪</span>
        </span>
      )}
    </button>
  );
}

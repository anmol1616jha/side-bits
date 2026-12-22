"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { EventSettings } from "@side-bits/santa-shared";
import { Avatar } from "../components/avatar";
import { Curtain, useCurtain } from "../components/curtain";
import {
  Bauble,
  Bunting,
  CandyCane,
  Gingerbread,
  Holly,
  MoonAndSleigh,
  Stocking,
} from "../components/decor";
import { LoginForm } from "../components/login-form";
import { getToken, warmUp } from "../lib/api";
import { COMPANY, EVENT_FALLBACK } from "../lib/brand";
import { useSession } from "../lib/session";

const noop = () => () => undefined;

/** Only same-site Santa paths, so ?next= can't send anyone elsewhere. */
function safeNext(value: string | null): string {
  return value && /^\/santa(\/[\w\-/?=&]*)?$/.test(value) && value !== "/santa/login"
    ? value
    : "/santa/home";
}

function day(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone,
  }).format(new Date(iso));
}

function time(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(new Date(iso));
}

interface WeekDay {
  fallback: string;
  at?: string;
  title: string;
  text: string;
  ribbon: string;
}

function weekFor(s: EventSettings | undefined): WeekDay[] {
  const tz = s?.timezone ?? "Asia/Kolkata";
  const limit = s?.messageCharacterLimit ?? 400;
  return [
    {
      fallback: "Mon",
      at: s && day(s.profileOpenAt, tz),
      title: "Doors open",
      text: "Pick one of 50 avatars, add 2–4 photos and answer five prompts, from comfort food to a fact nobody knows.",
      ribbon: "#c21f30",
    },
    {
      fallback: "Tue",
      at: s && `${day(s.assignmentRevealAt, tz)} · ${time(s.assignmentRevealAt, tz)}`,
      title: "Your envelope unseals",
      text: `One golden envelope, one colleague. Study their profile, then wrap a link gift with a note of up to ${limit} characters.`,
      ribbon: "#1f6b45",
    },
    {
      fallback: "Wed",
      at: s && day(s.additionalGiftsOpenAt, tz),
      title: "Extra cheer",
      text: "Send extra gifts, signed with your name, to anyone who made your year. Your main gift stays editable until the reveal.",
      ribbon: "#c9952f",
    },
    {
      fallback: "Thu",
      at: s && `${day(s.liveRevealAt, tz)} · ${time(s.liveRevealAt, tz)}`,
      title: "The Great Reveal",
      text: s
        ? `Gifts opened live on the call, every Santa unmasked. Yours land under your tree at ${time(s.publicRevealAt, tz)}.`
        : "Gifts opened live on the call, every Santa unmasked, then yours land under your tree.",
      ribbon: "#c21f30",
    },
  ];
}

const ELF_CODE = [
  {
    icon: "🤫",
    title: "Mum's the word",
    text: "No hints in chat until the reveal. Not even a wink.",
  },
  {
    icon: "🔗",
    title: "Gifts are links",
    text: "A gift that made me think of you… a present, a song, a laugh, an inside joke, or a little surprise just for you.",
  },
  {
    icon: "💌",
    title: "Kind & office-safe",
    text: "HR checks every link before Thursday. Keep notes warm and work-friendly.",
  },
  {
    icon: "🎧",
    title: "Laptop + headphones",
    text: "The village is built for big screens. Bring sound for the reveal.",
  },
];

export function Entrance({ withCurtain }: { withCurtain: boolean }) {
  const { me, event } = useSession();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  // While the saved login is still being checked, a saved token counts as logged in.
  const hasToken = useSyncExternalStore(
    noop,
    () => Boolean(getToken()),
    () => false,
  );
  const loggedIn = me ? true : me === null ? false : hasToken;
  const curtain = useCurtain({ enabled: withCurtain, loggedIn });
  const state = curtain.state;
  const settings = event?.settings;

  useEffect(warmUp, []);
  // On /santa/login, someone already signed in goes straight on.
  useEffect(() => {
    if (!withCurtain && me) router.replace(next);
  }, [withCurtain, me, next, router]);

  const dates = settings
    ? `${day(settings.profileOpenAt, settings.timezone)} – ${day(settings.readOnlyAt, settings.timezone)}`
    : null;

  return (
    <div className="relative flex h-dvh min-h-[42rem] flex-col overflow-hidden">
      <Curtain
        state={state}
        onOpen={curtain.open}
        eventName={settings?.eventName ?? EVENT_FALLBACK}
        dates={dates}
      />
      <HangingDecor />
      <Bunting
        text={COMPANY}
        className="pointer-events-none absolute top-[3.2rem] left-1/2 z-0 -translate-x-1/2"
      />
      <MoonAndSleigh className="absolute top-[4.5rem] right-[22%] h-24 w-[70%]" />

      <div
        inert={state === "closed"}
        className="relative mx-auto grid w-full max-w-[68rem] flex-1 grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-10 px-8 pt-24 pb-10"
      >
        <Handbook settings={settings} />
        <div className="santa-rise relative" style={{ animationDelay: "250ms" }}>
          <Holly size={96} className="absolute -top-9 -left-8 z-10 -rotate-12" />
          <CandyCane size={110} className="absolute -right-10 bottom-6 z-10 rotate-[14deg]" />
          <div className="santa-card santa-card-trim p-8">
            {me ? (
              <SignedIn name={me.displayName} avatarId={me.avatarId} />
            ) : (
              <>
                <div className="text-center">
                  <h2 className="santa-display text-3xl font-semibold text-(--santa-berry)">
                    Welcome, elf
                  </h2>
                  <p className="santa-muted mt-1 text-sm">
                    Log in with your work email and the password HR gave you.
                  </p>
                </div>
                <LoginForm next={next} />
                <p className="santa-muted mt-5 text-center text-xs">
                  Lost your password? HR can reset it in a minute.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SignedIn({ name, avatarId }: { name: string; avatarId: number | null }) {
  const { logout } = useSession();
  const first = name.trim().split(/\s+/)[0];
  return (
    <div className="flex flex-col items-center text-center">
      <Avatar id={avatarId} size={84} />
      <h2 className="santa-display mt-3 text-3xl font-semibold text-(--santa-berry)">
        Welcome back{first ? `, ${first}` : ""}!
      </h2>
      <p className="santa-muted mt-1 text-sm">The Christmas village missed you.</p>
      <Link href="/santa/home" className="santa-btn santa-btn-primary mt-6 w-full">
        Enter the Village Square
      </Link>
      <button
        type="button"
        onClick={() => void logout()}
        className="mt-3 text-sm font-semibold text-(--santa-berry) underline"
      >
        Not you? Log out
      </button>
    </div>
  );
}

function Handbook({ settings }: { settings: EventSettings | undefined }) {
  const week = weekFor(settings);
  return (
    <section className="santa-card santa-card-trim santa-rise relative p-7" aria-labelledby="hb">
      <Gingerbread size={64} className="absolute -bottom-6 -left-6 -rotate-12" />
      <div className="flex items-center gap-3">
        <Holly size={58} />
        <div>
          <h2 id="hb" className="santa-display text-3xl font-semibold text-(--santa-berry)">
            The Elf Handbook
          </h2>
          <p className="santa-muted text-sm">
            How {settings?.eventName ?? EVENT_FALLBACK} works, in four days.
          </p>
        </div>
        <span className="santa-seal ml-auto" aria-hidden="true">
          ★
        </span>
      </div>

      <ol className="mt-5 grid grid-cols-4 gap-2.5">
        {week.map((d) => (
          <li key={d.fallback} className="santa-door" style={{ ["--ribbon" as string]: d.ribbon }}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-(--santa-cranberry)">
              {d.at ?? d.fallback}
            </p>
            <p className="santa-display mt-0.5 text-base leading-tight font-semibold text-(--santa-ink)">
              {d.title}
            </p>
            <p className="mt-1 text-[12.5px] leading-snug text-(--santa-muted)">{d.text}</p>
          </li>
        ))}
      </ol>

      <h3 className="santa-display mt-5 text-lg font-semibold text-(--santa-berry)">
        The Elf Code
      </h3>
      <ul className="mt-2 grid grid-cols-2 gap-x-5 gap-y-2.5">
        {ELF_CODE.map((rule) => (
          <li key={rule.title} className="flex gap-2.5">
            <span className="text-xl leading-none" aria-hidden="true">
              {rule.icon}
            </span>
            <p className="text-[13px] leading-snug text-(--santa-muted)">
              <strong className="text-(--santa-ink)">{rule.title}.</strong> {rule.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Baubles and stockings hanging from the curtain rail at both edges. */
function HangingDecor() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-10 z-0" aria-hidden="true">
      <div className="absolute left-[4.5rem] flex items-start gap-3">
        <Bauble color="red" string={40} size={34} className="santa-sway" />
        <Bauble color="gold" string={90} size={28} className="santa-sway [animation-delay:-1.3s]" />
        <Bauble
          color="green"
          string={20}
          size={30}
          className="santa-sway [animation-delay:-2.1s]"
        />
      </div>
      <div className="absolute right-[4.5rem] flex items-start gap-3">
        <Bauble color="blue" string={24} size={30} className="santa-sway [animation-delay:-0.7s]" />
        <Stocking size={44} className="santa-sway mt-8 [animation-delay:-1.8s]" />
        <Bauble color="red" string={70} size={34} className="santa-sway [animation-delay:-2.6s]" />
      </div>
    </div>
  );
}

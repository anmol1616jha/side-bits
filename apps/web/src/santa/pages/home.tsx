"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  EVENT_STATES,
  MIN_PHOTOS,
  TIMELINE_FIELDS,
  TIMELINE_LABELS,
  formatEventTime,
  isAtLeast,
  receivedGiftsVisible,
  type CommunityStats,
  type EventInfo,
  type GiftStudioState,
  type Me,
} from "@side-bits/santa-shared";
import { CompanyTree } from "../components/ambient";
import { AppShell } from "../components/app-shell";
import { Avatar } from "../components/avatar";
import { EnvelopeArt, EnvelopeReveal } from "../components/envelope-reveal";
import { GiftPile } from "../components/gift-pile";
import { useGiftPiles } from "../lib/use-gift-piles";
import { api } from "../lib/api";
import { COMPANY } from "../lib/brand";
import { useSession } from "../lib/session";
import { useCountdown } from "../lib/use-countdown";

function greeting(timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(
      new Date(),
    ),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function nextMilestone(event: EventInfo) {
  // When HR pins a phase by hand, the clock-based countdown would be misleading.
  if (event.settings.stateOverride) return null;
  const now = new Date(event.serverTime).getTime();
  const field = TIMELINE_FIELDS.find((f) => new Date(event.settings[f]).getTime() > now);
  return field ? { label: TIMELINE_LABELS[field], at: event.settings[field] } : null;
}

export function HomePage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const { me, event } = useSession();
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const piles = useGiftPiles();

  useEffect(() => {
    api<CommunityStats>("/api/community")
      .then(setStats)
      .catch(() => undefined);
  }, []);

  if (!me || !event) return null;
  const milestone = nextMilestone(event);

  return (
    <>
      <PhaseBanner event={event} participates={me.participates} isAdmin={me.role === "admin"} />
      <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-6 pt-4">
        <div className="space-y-6">
          <section className="santa-card santa-rise flex items-center gap-6 p-7">
            <Avatar id={me.avatarId} size={104} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-(--santa-red)">
                {greeting(event.settings.timezone)}
              </p>
              <h1 className="santa-display truncate text-4xl font-semibold text-(--santa-berry)">
                {me.displayName || "Mystery elf"}!
              </h1>
              <p className="santa-muted mt-1">
                {me.participates
                  ? "Welcome to the Christmas Village. Here's everything happening this week."
                  : "You're running the Christmas village this year. North Pole Control has everything you need."}
              </p>
            </div>
            {milestone && (
              <Countdown
                label={milestone.label}
                at={milestone.at}
                timeZone={event.settings.timezone}
              />
            )}
          </section>

          <div className="grid grid-cols-2 gap-6">
            {me.participates ? <ProfileChecklist me={me} /> : <HrCard />}
            <AssignmentCard event={event} participates={me.participates} />
          </div>

          <TimelineCard event={event} />
        </div>

        <section
          className="santa-card-dark santa-rise flex flex-col items-center p-7 text-center"
          style={{ animationDelay: "120ms" }}
        >
          <h2 className="santa-display text-2xl font-semibold text-(--santa-gold)">
            The {COMPANY} Tree
          </h2>
          <p className="mt-1 text-sm text-(--santa-ice)/85">
            Stars and lights switch on as everyone finishes their profile.
          </p>
          <div className="relative my-3">
            <CompanyTree
              total={stats?.participants ?? 0}
              lit={stats?.profilesComplete ?? 0}
              size={280}
              label={`The ${COMPANY} Tree`}
            />
            {me.participates && (piles[me.id] ?? 0) > 0 && (
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                <GiftPile
                  boxes={piles[me.id] ?? 0}
                  size={150}
                  label="Your gifts"
                  unlockedHref={receivedGiftsVisible(event.state) ? "/santa/my-gifts" : undefined}
                />
              </div>
            )}
          </div>
          {stats && (
            <p className="text-lg">
              <span className="font-bold text-(--santa-gold)">{stats.profilesComplete}</span> of{" "}
              {stats.participants} elves are ready for Christmas
            </p>
          )}
          {me.participates && !me.profileComplete && !isAtLeast(event.state, "LIVE_REVEAL") ? (
            <>
              <p className="mt-3 text-sm text-(--santa-ice)">
                ✨ Your light is still off. Finish your profile to switch it on!
              </p>
              <Link href="/santa/profile" className="santa-btn santa-btn-gold mt-3">
                Light up the tree
              </Link>
            </>
          ) : (
            <>
              {me.participates && me.profileComplete && (
                <p className="mt-3 text-sm text-(--santa-gold)">
                  🌟 Your light is shining on the tree.
                </p>
              )}
              <Link href="/santa/people" className="santa-btn santa-btn-gold mt-3">
                Meet your colleagues
              </Link>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function PhaseBanner({
  event,
  participates,
  isAdmin,
}: {
  event: EventInfo;
  participates: boolean;
  isAdmin: boolean;
}) {
  let content: { text: string; href?: string; cta?: string } | null = null;
  if (event.state === "LIVE_REVEAL") {
    content = isAdmin
      ? {
          text: "🎭 The live reveal is on! Share your screen and open the stage.",
          href: "/santa/reveal",
          cta: "Open the reveal stage",
        }
      : { text: "🎭 The great reveal is happening right now. Join the meeting!" };
  } else if (event.state === "PUBLIC_REVEAL") {
    content = participates
      ? {
          text: "🎁 Your gifts are unwrapped! See everything you received, and who sent it.",
          href: "/santa/my-gifts",
          cta: "Open my gifts",
        }
      : { text: "🎁 Gifts are unwrapped for everyone." };
  } else if (event.state === "MEMORY_READ_ONLY") {
    content = {
      text: "🎄 The Christmas village is closed for the year. Thank you, elves!",
      href: "/santa/memory",
      cta: "Browse the memories",
    };
  }
  if (!content) return null;
  return (
    <div className="santa-rise mt-2 flex items-center justify-between gap-4 rounded-2xl bg-(--santa-gold) px-6 py-3 font-semibold text-(--santa-night)">
      <span>{content.text}</span>
      {content.href && (
        <Link href={content.href} className="santa-btn santa-btn-primary santa-btn-small shrink-0">
          {content.cta}
        </Link>
      )}
    </div>
  );
}

function Countdown({ label, at, timeZone }: { label: string; at: string; timeZone: string }) {
  const left = useCountdown(at);
  if (!left) return null;
  return (
    <div className="shrink-0 rounded-2xl bg-(--santa-evergreen) px-5 py-4 text-center text-(--santa-cream)">
      <p className="text-xs font-semibold uppercase tracking-wider text-(--santa-gold)">{label}</p>
      <p className="santa-display text-3xl font-semibold">{left}</p>
      <p className="text-xs text-(--santa-ice)/80">{formatEventTime(at, timeZone)}</p>
    </div>
  );
}

function ProfileChecklist({ me }: { me: Me }) {
  const items = [
    { done: me.displayName.trim().length > 0, label: "Add your name" },
    { done: me.avatarId !== null, label: "Pick a festive avatar" },
    { done: me.description.trim().length > 0, label: "Write a little about yourself" },
    {
      done: me.photoIds.length >= MIN_PHOTOS,
      label: `Add at least ${MIN_PHOTOS} photos (${me.photoIds.length} so far)`,
    },
  ];
  return (
    <section className="santa-card santa-rise p-6" style={{ animationDelay: "60ms" }}>
      <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">
        {me.profileComplete ? "Your profile is all wrapped up 🎁" : "Finish your profile"}
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`grid size-5 place-items-center rounded-full text-xs font-bold ${
                item.done
                  ? "bg-(--santa-evergreen) text-(--santa-cream)"
                  : "border-2 border-(--santa-berry)/30"
              }`}
            >
              {item.done ? "✓" : ""}
            </span>
            <span className={item.done ? "santa-muted line-through" : ""}>{item.label}</span>
            <span className="sr-only">{item.done ? "(done)" : "(to do)"}</span>
          </li>
        ))}
      </ul>
      <Link href="/santa/profile" className="santa-btn santa-btn-primary santa-btn-small mt-4">
        {me.profileComplete ? "Edit profile" : "Continue"}
      </Link>
    </section>
  );
}

function HrCard() {
  return (
    <section className="santa-card santa-rise p-6" style={{ animationDelay: "60ms" }}>
      <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">
        North Pole Control
      </h2>
      <p className="santa-muted mt-2 text-sm">
        Add people, hand out passwords, check profiles and adjust the timeline.
      </p>
      <Link href="/santa/admin" className="santa-btn santa-btn-primary santa-btn-small mt-4">
        Open North Pole Control
      </Link>
    </section>
  );
}

function AssignmentCard({ event, participates }: { event: EventInfo; participates: boolean }) {
  const [studio, setStudio] = useState<GiftStudioState | null>(null);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    if (!participates) return;
    api<GiftStudioState>("/api/gifts/studio")
      .then(setStudio)
      .catch(() => undefined);
  }, [participates, event.state]);

  const view = studio?.assignment;
  const recipient = view?.status === "ready" ? view.recipient : null;
  const opened = Boolean(view?.openedAt);

  return (
    <section
      className="santa-card santa-rise flex flex-col items-center p-6 text-center"
      style={{ animationDelay: "90ms" }}
    >
      {recipient && opened ? (
        <>
          <Avatar id={recipient.avatarId} size={64} />
          <p className="mt-2 text-xs font-bold uppercase tracking-wider text-(--santa-red)">
            You&apos;re gifting
          </p>
          <h2 className="santa-display text-xl font-semibold text-(--santa-berry)">
            {recipient.displayName || "A mystery elf"}
          </h2>
          {studio?.mainGift ? (
            <p className="mt-1 text-sm font-semibold text-(--santa-berry)">
              Gift wrapped ✓
              {studio.mainGift.flagNote && (
                <span className="text-(--santa-red)"> · HR left you a note</span>
              )}
            </p>
          ) : (
            <p className="mt-1 text-sm font-semibold text-(--santa-red)">
              Your Secret Santa gift is still waiting to be wrapped!
            </p>
          )}
          <Link href="/santa/gifts" className="santa-btn santa-btn-primary santa-btn-small mt-3">
            {studio?.mainGift ? "Open Santa's Workshop" : "Wrap their gift"}
          </Link>
        </>
      ) : (
        <>
          <div className="santa-sway">
            <EnvelopeArt width={120} />
          </div>
          <h2 className="santa-display mt-2 text-xl font-semibold text-(--santa-berry)">
            Your Secret Santa match
          </h2>
          {recipient ? (
            <button
              type="button"
              className="santa-btn santa-btn-primary santa-btn-small mt-3"
              onClick={() => setRevealing(true)}
            >
              Open your envelope
            </button>
          ) : (
            <p className="santa-muted mt-1 text-sm">
              {!participates
                ? "Participants open their envelopes on assignment day."
                : view?.status === "pending" && isAtLeast(event.state, "ASSIGNMENTS_OPEN")
                  ? "The elves are still drawing names. Check back shortly!"
                  : `Sealed until ${formatEventTime(event.settings.assignmentRevealAt, event.settings.timezone)}. No peeking!`}
            </p>
          )}
        </>
      )}
      {revealing && (
        <EnvelopeReveal
          onOpened={(next) =>
            setStudio((current) => (current ? { ...current, assignment: next } : current))
          }
          onClose={() => setRevealing(false)}
        />
      )}
    </section>
  );
}

const MILESTONES: Record<
  (typeof TIMELINE_FIELDS)[number],
  { icon: string; title: string; color: string }
> = {
  profileOpenAt: { icon: "🏡", title: "Village opens", color: "#c21f30" },
  assignmentRevealAt: { icon: "✉️", title: "Envelopes open", color: "#1f6b45" },
  giftSubmissionOpenAt: { icon: "🎁", title: "Wrapping begins", color: "#c9952f" },
  additionalGiftsOpenAt: { icon: "💌", title: "Extra cheer", color: "#3b6fd1" },
  liveRevealAt: { icon: "🎭", title: "Live reveal", color: "#c21f30" },
  publicRevealAt: { icon: "🎄", title: "Gifts under the tree", color: "#1f6b45" },
  readOnlyAt: { icon: "📸", title: "Memory Lane", color: "#c9952f" },
};

function shortWhen(iso: string, timeZone: string): [string, string] {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone,
  }).format(date);
  const time = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(date);
  return [day, time];
}

/** The week as baubles on a string of lights: done ones glow gold, the next one swings. */
function TimelineCard({ event }: { event: EventInfo }) {
  const { settings } = event;
  // When assignments and gift submission open together, show them as one step.
  const fields = TIMELINE_FIELDS.filter(
    (f) =>
      f !== "giftSubmissionOpenAt" || settings.giftSubmissionOpenAt !== settings.assignmentRevealAt,
  );
  // Each milestone starts the next phase, so a phase pinned by HR is respected too.
  const reached = (field: (typeof TIMELINE_FIELDS)[number]) =>
    isAtLeast(event.state, EVENT_STATES[TIMELINE_FIELDS.indexOf(field) + 1]!);
  const nextIndex = fields.findIndex((f) => !reached(f));
  return (
    <section className="santa-card-dark santa-rise p-5" style={{ animationDelay: "150ms" }}>
      <div className="flex items-baseline justify-between">
        <h2 className="santa-display text-xl font-semibold text-(--santa-gold)">The week ahead</h2>
        <p className="text-xs text-(--santa-ice)/70">
          {nextIndex === -1
            ? "That's a wrap. What a week! ✨"
            : `Up next: ${MILESTONES[fields[nextIndex]!].title}`}
        </p>
      </div>
      <div className="relative mt-2">
        <svg
          className="absolute inset-x-0 top-0 h-6 w-full"
          preserveAspectRatio="none"
          viewBox="0 0 100 10"
          aria-hidden="true"
        >
          <path
            d="M0 1 Q 7 9 14.3 1 T 28.6 1 T 42.9 1 T 57.1 1 T 71.4 1 T 85.7 1 T 100 1"
            fill="none"
            stroke="#e6b445"
            strokeOpacity="0.55"
            strokeWidth="0.5"
          />
        </svg>
        <ol
          className="relative grid gap-1"
          style={{ gridTemplateColumns: `repeat(${fields.length}, minmax(0, 1fr))` }}
        >
          {fields.map((field, i) => {
            const m = MILESTONES[field];
            const done = reached(field);
            const isNext = i === nextIndex;
            const [day, time] = shortWhen(settings[field], settings.timezone);
            return (
              <li key={field} className="flex flex-col items-center pt-3 text-center">
                <div
                  className={`santa-bauble ${isNext ? "santa-sway" : ""}`}
                  data-state={done ? "done" : isNext ? "next" : "later"}
                  style={{ ["--bauble" as string]: m.color }}
                >
                  <span className="santa-bauble-cap" aria-hidden="true" />
                  <span className="text-xl" aria-hidden="true">
                    {m.icon}
                  </span>
                  {done && (
                    <span className="santa-bauble-check" aria-label="Done">
                      ✓
                    </span>
                  )}
                </div>
                <p
                  className={`mt-2 text-[12px] leading-tight font-bold ${done ? "text-(--santa-gold)" : isNext ? "text-(--santa-cream)" : "text-(--santa-ice)/70"}`}
                >
                  {m.title}
                </p>
                <p className="mt-0.5 text-[11px] leading-tight text-(--santa-ice)/65">
                  {day} · {time}
                </p>
                {isNext && (
                  <span className="mt-1 rounded-full bg-(--santa-red) px-2 py-px text-[10px] font-extrabold tracking-wider text-[#fff] uppercase">
                    Up next
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { STATE_LABELS, isAtLeast, type EventState, type Me } from "@side-bits/santa-shared";
import { Avatar } from "./avatar";
import { StringLights } from "./ambient";
import { useFullscreen } from "../lib/use-fullscreen";
import { useSession } from "../lib/session";
import { COMPANY } from "../lib/brand";

interface NavItem {
  href: string;
  label: string;
}

/** The menu follows the event: gifts while they're being sent, then "My gifts" and the memory wall. */
function navFor(me: Me, state: EventState | undefined): NavItem[] {
  const after = (target: EventState) => (state ? isAtLeast(state, target) : false);
  const items: (NavItem | false)[] = [
    { href: "/santa/home", label: "Christmas HQ" },
    { href: "/santa/people", label: "Colleagues" },
    me.participates && !after("PUBLIC_REVEAL") && { href: "/santa/gifts", label: "Gift Studio" },
    me.participates && after("PUBLIC_REVEAL") && { href: "/santa/my-gifts", label: "My gifts" },
    after("MEMORY_READ_ONLY") && { href: "/santa/memory", label: "Memories" },
    { href: "/santa/profile", label: "My profile" },
    me.role === "admin" && { href: "/santa/reveal", label: "Reveal stage" },
    me.role === "admin" && { href: "/santa/admin", label: "HR desk" },
  ];
  return items.filter((item): item is NavItem => Boolean(item));
}

export function FullPageMessage({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid min-h-dvh place-items-center text-lg text-(--santa-ice)">
      {children}
    </div>
  );
}

/**
 * Header and login guard for every signed-in page. `admin` pages also require the HR role.
 * `stage` pages (the live reveal) use the full width, and in full screen drop the menu so the
 * show fills the screen. They size themselves with `var(--santa-chrome)`, the height above them.
 */
export function AppShell({
  children,
  admin = false,
  stage = false,
}: {
  children: ReactNode;
  admin?: boolean;
  stage?: boolean;
}) {
  const { me, event, logout } = useSession();
  const [fullscreen] = useFullscreen();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (me === null) router.replace(`/santa/login?next=${encodeURIComponent(pathname)}`);
  }, [me, router, pathname]);

  if (me === undefined)
    return <FullPageMessage>Lighting up the Christmas village…</FullPageMessage>;
  if (me === null) return <FullPageMessage>Taking you to the login page…</FullPageMessage>;
  if (admin && me.role !== "admin") {
    return (
      <FullPageMessage>
        <div className="text-center">
          <p>This corner of the village is for HR elves only.</p>
          <Link href="/santa/home" className="mt-4 inline-block underline">
            Back to Christmas HQ
          </Link>
        </div>
      </FullPageMessage>
    );
  }

  const nav = navFor(me, event?.state);
  const bare = stage && fullscreen;
  const width = stage ? "max-w-none px-6" : "max-w-7xl px-8";

  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ "--santa-chrome": bare ? "2.5rem" : "7.5rem" } as CSSProperties}
    >
      <StringLights className="h-6" count={36} />
      <header
        className={`mx-auto flex w-full items-center gap-6 pb-3 ${width} ${bare ? "hidden" : ""}`}
      >
        <Link
          href="/santa/home"
          className="santa-display flex flex-col text-2xl leading-none font-semibold text-(--santa-gold)"
        >
          <span className="font-(family-name:--font-santa-body) text-[10px] font-extrabold tracking-[0.35em] text-(--santa-ice)/80 uppercase">
            {COMPANY}
          </span>
          Secret Santa
        </Link>
        {event && (
          <span className="rounded-full border border-(--santa-gold)/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-(--santa-gold)">
            {STATE_LABELS[event.state]}
          </span>
        )}
        <nav aria-label="Secret Santa" className="ml-auto flex items-center gap-1">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-(--santa-cream) text-(--santa-night)"
                    : "text-(--santa-ice) hover:bg-[#fff]/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 border-l border-[#fff]/15 pl-5">
          <Link
            href="/santa/account"
            className="flex items-center gap-2 rounded-full pr-2 hover:bg-[#fff]/10"
            title="Account"
          >
            <Avatar id={me.avatarId} size={36} />
            <span className="max-w-32 truncate text-sm font-semibold">
              {me.displayName || me.email}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-sm text-(--santa-ice) underline-offset-4 hover:underline"
          >
            Log out
          </button>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 ${width} ${stage ? "pb-3" : "pb-10"}`}>
        {children}
      </main>
    </div>
  );
}

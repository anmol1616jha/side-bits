"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import {
  Armchair,
  Compass,
  DoorOpen,
  Drama,
  FerrisWheel,
  Gift,
  House,
  Images,
  TreePine,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { STATE_LABELS, isAtLeast, type EventState, type Me } from "@side-bits/santa-shared";
import { Avatar } from "./avatar";
import { SkySleigh, StringLights } from "./ambient";
import { useFullscreen } from "../lib/use-fullscreen";
import { useSession } from "../lib/session";
import { COMPANY } from "../lib/brand";

interface NavItem {
  href: string;
  label: string;
  /** The plain meaning, shown in small print under the fun name. */
  hint: string;
  icon: LucideIcon;
}

/** The menu follows the event: the workshop while gifts are being sent, then "Under My Tree" and Memory Lane. */
function navFor(me: Me, state: EventState | undefined): NavItem[] {
  const after = (target: EventState) => (state ? isAtLeast(state, target) : false);
  const items: (NavItem | false)[] = [
    { href: "/santa/home", label: "Village Square", hint: "Home", icon: House },
    { href: "/santa/people", label: "Village Folks", hint: "Colleagues", icon: Users },
    me.participates &&
      !after("PUBLIC_REVEAL") && {
        href: "/santa/gifts",
        label: "Santa's Workshop",
        hint: "Send gifts",
        icon: Gift,
      },
    me.participates &&
      after("PUBLIC_REVEAL") && {
        href: "/santa/my-gifts",
        label: "Under My Tree",
        hint: "Your gifts",
        icon: TreePine,
      },
    after("MEMORY_READ_ONLY") && {
      href: "/santa/memory",
      label: "Memory Lane",
      hint: "Memories",
      icon: Images,
    },
    // Games until the boards freeze, and their final standings until Memory Lane opens.
    !after("MEMORY_READ_ONLY") && {
      href: "/santa/carnival",
      label: "Carnival",
      hint: "Games",
      icon: FerrisWheel,
    },
    { href: "/santa/profile", label: "My Little Corner", hint: "Your profile", icon: Armchair },
    // The reveal is over once Memory Lane opens; the page still works by link.
    me.role === "admin" &&
      !after("MEMORY_READ_ONLY") && {
        href: "/santa/reveal",
        label: "Christmas Theatre",
        hint: "Live reveal",
        icon: Drama,
      },
    me.role === "admin" && {
      href: "/santa/admin",
      label: "North Pole Control",
      hint: "HR desk",
      icon: Compass,
    },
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
            Back to the Village Square
          </Link>
        </div>
      </FullPageMessage>
    );
  }

  const nav = navFor(me, event?.state);
  const bare = stage && fullscreen;
  const width = stage ? "max-w-none px-6" : "max-w-7xl px-8";
  // With six or more tabs the leave button drops to an icon (with a tooltip) so one row fits.
  const compact = nav.length >= 6;
  const who = me.displayName || me.email;

  return (
    <div
      className="flex min-h-dvh flex-col"
      style={{ "--santa-chrome": bare ? "2.5rem" : "7.5rem" } as CSSProperties}
    >
      <StringLights className="h-6" count={36} />
      {!bare && <SkySleigh />}
      <header
        className={`mx-auto flex w-full items-center gap-6 pb-3 ${width} ${bare ? "hidden" : ""}`}
      >
        <div className="flex shrink-0 flex-col items-start gap-1">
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
            <span className="rounded-full border border-(--santa-gold)/40 px-2 py-px text-[10px] font-semibold tracking-wide whitespace-nowrap text-(--santa-gold) uppercase">
              {STATE_LABELS[event.state]}
            </span>
          )}
        </div>
        <nav aria-label="Secret Santa" className="ml-auto flex items-center gap-1">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-2xl py-1.5 whitespace-nowrap transition-colors ${compact ? "px-2.5" : "px-3"} ${
                  active
                    ? "bg-(--santa-cream) text-(--santa-night)"
                    : "text-(--santa-ice) hover:bg-[#fff]/10"
                }`}
              >
                <Icon aria-hidden size={18} strokeWidth={2.25} className="shrink-0" />
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-semibold">{item.label}</span>
                  <span
                    className={`text-[11px] font-medium ${active ? "text-(--santa-night)/65" : "text-(--santa-ice)/65"}`}
                  >
                    {item.hint}
                  </span>
                </span>
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2 border-l border-[#fff]/15 pl-4">
          <Link
            href="/santa/account"
            aria-label={`Your account: ${who}`}
            title={`Your account · ${who}`}
            className="rounded-full ring-(--santa-gold) hover:ring-2"
          >
            <Avatar id={me.avatarId} size={36} />
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Leave the Village (log out)"
            title={compact ? "Leave the Village (log out)" : undefined}
            className="flex items-center gap-2 rounded-2xl px-3 py-1.5 whitespace-nowrap text-(--santa-ice) transition-colors hover:bg-[#fff]/10"
          >
            <DoorOpen aria-hidden size={18} strokeWidth={2.25} className="shrink-0" />
            {!compact && (
              <span className="flex flex-col text-left leading-tight">
                <span className="text-sm font-semibold">Leave the Village</span>
                <span className="text-[11px] font-medium text-(--santa-ice)/65">Log out</span>
              </span>
            )}
          </button>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 ${width} ${stage ? "pb-3" : "pb-10"}`}>
        {children}
      </main>
    </div>
  );
}

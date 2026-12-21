import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Fraunces, Nunito_Sans } from "next/font/google";
import { SantaFrame } from "@/santa/components/frame";
import { SessionProvider } from "@/santa/lib/session";
import "@/santa/santa.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-santa-display", display: "swap" });
const body = Nunito_Sans({ subsets: ["latin"], variable: "--font-santa-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "KrazyTech Secret Santa", template: "%s · KrazyTech Secret Santa" },
  description:
    "Our team's Secret Santa week: profiles, mystery matches, anonymous gifts and a live reveal.",
  robots: { index: false, follow: false },
};

/** Virtual Secret Santa has its own full-screen world, without the side-bits header and footer. */
export default function SantaLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${display.variable} ${body.variable} flex-1`}>
      <SessionProvider>
        <SantaFrame>{children}</SantaFrame>
      </SessionProvider>
    </div>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono, Oxanium } from "next/font/google";
import { themeInitScript } from "@side-bits/ui";
import { siteConfig } from "@/config/site";
import { siteOpenGraph } from "@/lib/metadata";
import "./globals.css";

const bodyFont = Geist({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const headingFont = Oxanium({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});
const codeFont = Geist_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });

export const metadata: Metadata = {
  metadataBase: siteConfig.url,
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  // No canonical or og:url here: every page inherits the layout's metadata, and
  // pointing them all at the homepage would hide them from search engines.
  openGraph: siteOpenGraph,
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before hydration, so the server markup differs on purpose.
    <html
      lang="en"
      className={`${bodyFont.variable} ${headingFont.variable} ${codeFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      {/* The site chrome lives in (site)/layout.tsx so other route groups can bring their own. */}
      <body className="flex flex-col">{children}</body>
    </html>
  );
}

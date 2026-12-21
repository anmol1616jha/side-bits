import type { ReactNode } from "react";
import { SkipLink } from "@side-bits/ui";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const MAIN_CONTENT_ID = "main-content";

/** Header, footer and skip link around every side-bits page. */
export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink targetId={MAIN_CONTENT_ID} />
      <SiteHeader />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { RevealPage } from "@/santa/pages/reveal";

export const metadata: Metadata = { title: "Christmas Theatre" };

export default function Page() {
  // Reads ?draw=1 (sent by the stage's "Next lucky draw"), which needs a Suspense boundary.
  return (
    <Suspense>
      <RevealPage />
    </Suspense>
  );
}

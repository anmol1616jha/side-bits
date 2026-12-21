import type { Metadata } from "next";
import { Suspense } from "react";
import { Entrance } from "@/santa/pages/landing";

export const metadata: Metadata = { title: { absolute: "KrazyTech Secret Santa" } };

export default function Page() {
  return (
    <Suspense>
      <Entrance withCurtain />
    </Suspense>
  );
}

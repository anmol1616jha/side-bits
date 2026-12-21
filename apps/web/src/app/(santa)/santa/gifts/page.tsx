import type { Metadata } from "next";
import { Suspense } from "react";
import { GiftStudioPage } from "@/santa/pages/gift-studio";

export const metadata: Metadata = { title: "Gift Studio" };

export default function Page() {
  // Reads ?to= (a colleague picked on the Colleagues page), which needs a Suspense boundary.
  return (
    <Suspense>
      <GiftStudioPage />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { PersonPage } from "@/santa/pages/person";

export const metadata: Metadata = { title: "Colleague" };

export default function Page() {
  // Reads the query string, which needs a Suspense boundary for static rendering.
  return (
    <Suspense>
      <PersonPage />
    </Suspense>
  );
}

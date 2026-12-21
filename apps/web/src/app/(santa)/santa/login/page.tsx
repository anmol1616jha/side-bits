import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPage } from "@/santa/pages/login";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  // Reads the query string, which needs a Suspense boundary for static rendering.
  return (
    <Suspense>
      <LoginPage />
    </Suspense>
  );
}

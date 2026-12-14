import type { Metadata } from "next";
import { Container } from "@side-bits/ui";
import { safeUnlockDestination } from "@/lib/private-access";
import { UnlockForm } from "./unlock-form";

export const metadata: Metadata = {
  title: "Password required",
  robots: { index: false, follow: false },
};

export default async function UnlockPage({ searchParams }: PageProps<"/unlock">) {
  const { next } = await searchParams;
  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-sm">
        <h1 className="mb-2 font-display text-display-md font-semibold">Password required</h1>
        <p className="mb-6 text-text-muted">This page is private. Enter the password to open it.</p>
        <UnlockForm next={safeUnlockDestination(next)} />
      </div>
    </Container>
  );
}

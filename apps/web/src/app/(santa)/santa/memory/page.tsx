import type { Metadata } from "next";
import { MemoryPage } from "@/santa/pages/memory";

export const metadata: Metadata = { title: "Christmas memories" };

export default function Page() {
  return <MemoryPage />;
}

import type { Metadata } from "next";
import { MemoryPage } from "@/santa/pages/memory";

export const metadata: Metadata = { title: "Memory Lane" };

export default function Page() {
  return <MemoryPage />;
}

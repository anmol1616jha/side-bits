import type { Metadata } from "next";
import { RevealStagePage } from "@/santa/pages/reveal-stage";

export const metadata: Metadata = { title: "Christmas Theatre · Stage" };

export default function Page() {
  return <RevealStagePage />;
}

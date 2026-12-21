import type { Metadata } from "next";
import { RevealStagePage } from "@/santa/pages/reveal-stage";

export const metadata: Metadata = { title: "Reveal stage" };

export default function Page() {
  return <RevealStagePage />;
}

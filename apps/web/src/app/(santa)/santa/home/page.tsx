import type { Metadata } from "next";
import { HomePage } from "@/santa/pages/home";

export const metadata: Metadata = { title: "Christmas HQ" };

export default function Page() {
  return <HomePage />;
}

import type { Metadata } from "next";
import { HomePage } from "@/santa/pages/home";

export const metadata: Metadata = { title: "Village Square" };

export default function Page() {
  return <HomePage />;
}

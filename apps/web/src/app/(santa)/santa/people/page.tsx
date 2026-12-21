import type { Metadata } from "next";
import { PeoplePage } from "@/santa/pages/people";

export const metadata: Metadata = { title: "Colleagues" };

export default function Page() {
  return <PeoplePage />;
}

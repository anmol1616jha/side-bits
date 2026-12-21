import type { Metadata } from "next";
import { PeoplePage } from "@/santa/pages/people";

export const metadata: Metadata = { title: "Village Folks" };

export default function Page() {
  return <PeoplePage />;
}

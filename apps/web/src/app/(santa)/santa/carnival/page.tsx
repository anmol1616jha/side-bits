import type { Metadata } from "next";
import { CarnivalPage } from "@/santa/pages/carnival";

export const metadata: Metadata = { title: "Christmas Carnival" };

export default function Page() {
  return <CarnivalPage />;
}

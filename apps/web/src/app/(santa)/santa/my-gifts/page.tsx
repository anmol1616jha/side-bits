import type { Metadata } from "next";
import { MyGiftsPage } from "@/santa/pages/my-gifts";

export const metadata: Metadata = { title: "Under My Tree" };

export default function Page() {
  return <MyGiftsPage />;
}

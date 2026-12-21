import type { Metadata } from "next";
import { MyGiftsPage } from "@/santa/pages/my-gifts";

export const metadata: Metadata = { title: "My gifts" };

export default function Page() {
  return <MyGiftsPage />;
}

import type { Metadata } from "next";
import { AdminPage } from "@/santa/pages/admin";

export const metadata: Metadata = { title: "North Pole Control" };

export default function Page() {
  return <AdminPage />;
}

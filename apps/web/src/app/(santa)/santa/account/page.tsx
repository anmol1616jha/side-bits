import type { Metadata } from "next";
import { AccountPage } from "@/santa/pages/account";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <AccountPage />;
}

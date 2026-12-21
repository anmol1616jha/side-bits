import type { Metadata } from "next";
import { ProfileEditPage } from "@/santa/pages/profile-edit";

export const metadata: Metadata = { title: "My Little Corner" };

export default function Page() {
  return <ProfileEditPage />;
}

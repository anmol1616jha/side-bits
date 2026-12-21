import type { Metadata } from "next";
import { ProfileEditPage } from "@/santa/pages/profile-edit";

export const metadata: Metadata = { title: "My profile" };

export default function Page() {
  return <ProfileEditPage />;
}

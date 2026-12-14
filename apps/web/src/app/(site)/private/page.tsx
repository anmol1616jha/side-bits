import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { Container, EmptyState, SectionHeading } from "@side-bits/ui";
import { ProjectGrid } from "@/components/project-grid";
import { hasPrivateAccess } from "@/lib/private-access";
import { PRIVATE_INDEX_PATH, getPrivateProjects } from "@/lib/registry";

/**
 * Password-protected listing of every private project. Like /private/[slug],
 * it is rendered per request, never linked or indexed (see next.config.ts and
 * proxy.ts), and checks access itself as well as in the proxy.
 */
export const metadata: Metadata = {
  title: "Private projects",
  robots: { index: false, follow: false },
};

export default async function PrivateProjectsPage() {
  if (!(await hasPrivateAccess())) {
    redirect(`/unlock?next=${encodeURIComponent(PRIVATE_INDEX_PATH)}`);
  }

  const projects = getPrivateProjects();

  return (
    <Container className="py-12 sm:py-16">
      <SectionHeading
        level={1}
        eyebrow="Private"
        title="Private projects"
        description="Hidden from the rest of the site and from search engines. Only visible with the password."
      />
      <div className="mt-10">
        {projects.length > 0 ? (
          <ProjectGrid projects={projects} headingLevel={2} />
        ) : (
          <EmptyState
            icon={<LockKeyhole className="size-8" strokeWidth={1.5} />}
            title="No private projects yet"
            description={`Set visibility: "private" in a project's config to list it here.`}
          />
        )}
      </div>
    </Container>
  );
}

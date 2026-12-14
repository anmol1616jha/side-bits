import type { ComponentType } from "react";
import { isPrivateProject } from "@side-bits/project-contract";
import Link from "next/link";
import { Archive, ArrowLeft } from "lucide-react";
import { EmptyState, ProjectShell, buttonClasses } from "@side-bits/ui";
import type { ProjectMetadata } from "@side-bits/project-contract";
import { StatusBadge } from "@/components/status-badge";
import { collectionPath, getCollection } from "@/lib/collections";
import { PRIVATE_INDEX_PATH } from "@/lib/registry";

/** The project page body, shared by the public /projects and the password-protected /private routes. */
export function ProjectPageView({
  project,
  ProjectApp,
}: {
  project: ProjectMetadata;
  /** Null for retired projects. */
  ProjectApp: ComponentType | null;
}) {
  // Private projects lead back to the private listing, not the public one.
  const back = isPrivateProject(project)
    ? { href: PRIVATE_INDEX_PATH, label: "Private projects" }
    : { href: "/explore", label: "All projects" };
  const collections = project.collectionSlugs
    .map((collectionSlug) => getCollection(collectionSlug))
    .filter((collection) => collection !== undefined);

  return (
    <ProjectShell
      title={project.title}
      summary={project.summary}
      instructions={project.instructions}
      dataHandling={project.dataHandling}
      layout={project.layout}
      breadcrumb={
        <Link
          href={back.href}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-muted hover:text-text"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2} />
          {back.label}
        </Link>
      }
      meta={
        <>
          <StatusBadge status={project.status} />
          {collections.map((collection) => (
            <Link
              key={collection.slug}
              href={collectionPath(collection.slug)}
              className="rounded-sm border border-border px-2 py-0.5 text-meta font-medium text-text-muted hover:border-text-muted hover:text-text"
            >
              {collection.title}
            </Link>
          ))}
        </>
      }
    >
      {ProjectApp ? (
        <ProjectApp />
      ) : (
        <EmptyState
          icon={<Archive className="size-8" strokeWidth={1.5} />}
          title="This bit has clocked out."
          description="It has been retired and is no longer available. The rest of the playground is still open."
          action={
            <Link href="/explore" className={buttonClasses({ variant: "secondary" })}>
              Explore other projects
            </Link>
          }
        />
      )}
    </ProjectShell>
  );
}

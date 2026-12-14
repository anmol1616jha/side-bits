import { notFound } from "next/navigation";
import { ProjectPageView } from "@/components/project-page-view";
import { pageMetadata } from "@/lib/metadata";
import { loadProjectApp } from "@/lib/project-apps";
import { getPublicEntries, getPublicEntry, projectPath } from "@/lib/registry";

export const dynamicParams = false;

// Private projects are not built here; they are served only at /private/<slug>.
export function generateStaticParams() {
  return getPublicEntries().map((entry) => ({ slug: entry.metadata.slug }));
}

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const project = getPublicEntry(slug)?.metadata;
  if (!project) return {};
  return {
    ...pageMetadata({
      title: project.title,
      description: project.seoDescription ?? project.description,
      path: projectPath(project.slug),
      defaultImage: false,
    }),
    // Retired projects keep their page for old links but drop out of search results.
    ...(project.status === "retired" ? { robots: { index: false } } : {}),
  };
}

export default async function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  const { slug } = await params;
  const entry = getPublicEntry(slug);
  if (!entry) notFound();

  const project = entry.metadata;
  const ProjectApp = project.status === "retired" ? null : await loadProjectApp(project.slug);
  return <ProjectPageView project={project} ProjectApp={ProjectApp} />;
}

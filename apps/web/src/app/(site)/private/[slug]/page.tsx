import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProjectPageView } from "@/components/project-page-view";
import { hasPrivateAccess } from "@/lib/private-access";
import { loadPrivateProjectApp } from "@/lib/private-project-apps";
import { getPrivateEntry, privateProjectPath } from "@/lib/registry";

/**
 * Password-protected projects. Rendered per request (it reads the access
 * cookie), never prebuilt, listed or put in the sitemap. next.config.ts also
 * sends `X-Robots-Tag: noindex` for every /private URL.
 */
const hidden = { index: false, follow: false } as const;

export async function generateMetadata({
  params,
}: PageProps<"/private/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const project = (await hasPrivateAccess()) ? getPrivateEntry(slug)?.metadata : undefined;
  // Without access, the title must not reveal what is behind the gate.
  return { title: project?.title ?? "Locked", robots: hidden };
}

export default async function PrivateProjectPage({ params }: PageProps<"/private/[slug]">) {
  const { slug } = await params;
  // Check access before the slug, so a locked visitor cannot tell which slugs exist.
  if (!(await hasPrivateAccess())) {
    redirect(`/unlock?next=${encodeURIComponent(privateProjectPath(slug))}`);
  }

  const entry = getPrivateEntry(slug);
  if (!entry) notFound();

  const project = entry.metadata;
  const ProjectApp =
    project.status === "retired" ? null : await loadPrivateProjectApp(project.slug);
  return <ProjectPageView project={project} ProjectApp={ProjectApp} />;
}

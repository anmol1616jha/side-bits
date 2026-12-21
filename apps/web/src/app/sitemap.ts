import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { collectionPath, getCollections } from "@/lib/collections";
import { getVisibleProjects, projectPath } from "@/lib/registry";

// Generated once at build time: the site is a static export.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  // Pages live at `/page/` (trailingSlash), so list them there, matching their canonical URLs.
  const url = (path: string) =>
    new URL(path.endsWith("/") ? path : `${path}/`, siteConfig.url).toString();
  const projects = getVisibleProjects();
  const latestUpdate = projects
    .map((project) => project.updatedAt)
    .sort()
    .at(-1);

  return [
    { url: url("/"), lastModified: latestUpdate },
    { url: url("/explore"), lastModified: latestUpdate },
    { url: url("/collections"), lastModified: latestUpdate },
    { url: url("/about") },
    ...getCollections().map((collection) => ({ url: url(collectionPath(collection.slug)) })),
    // Retired projects are excluded; their pages are also marked noindex.
    ...projects.map((project) => ({
      url: url(projectPath(project.slug)),
      lastModified: project.updatedAt,
    })),
  ];
}

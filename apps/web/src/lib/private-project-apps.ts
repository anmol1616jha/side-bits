import type { ComponentType } from "react";

/**
 * Loaders for private projects (`visibility: "private"`). Imported only by the
 * password-protected /private/[slug] route, so this code never ships with the
 * public project pages. Public projects go in project-apps.ts.
 */
export const privateProjectAppLoaders: Record<string, () => Promise<ComponentType>> = {
  "hidden-notes": () => import("@side-bits/sidequest-hidden-notes").then((m) => m.HiddenNotesApp),
};

export function loadPrivateProjectApp(slug: string): Promise<ComponentType> {
  const load = privateProjectAppLoaders[slug];
  if (!load) throw new Error(`No private app registered for project "${slug}".`);
  return load();
}

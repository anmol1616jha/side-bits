import type { ComponentType } from "react";
import { isPrivateProject, validateRegistry } from "@side-bits/project-contract";
import type { ProjectMetadata } from "@side-bits/project-contract";
import diceRoller from "@side-bits/sidequest-dice-roller/project.config";
import { DiceRollerPreview } from "@side-bits/sidequest-dice-roller/preview";
import hiddenNotes from "@side-bits/sidequest-hidden-notes/project.config";
import { HiddenNotesPreview } from "@side-bits/sidequest-hidden-notes/preview";
import jsonFixer from "@side-bits/sidequest-json-fixer/project.config";
import { JsonFixerPreview } from "@side-bits/sidequest-json-fixer/preview";
import randomTopicGenerator from "@side-bits/sidequest-random-topic-generator/project.config";
import { RandomTopicGeneratorPreview } from "@side-bits/sidequest-random-topic-generator/preview";
import tinyTextLab from "@side-bits/sidequest-tiny-text-lab/project.config";
import { TinyTextLabPreview } from "@side-bits/sidequest-tiny-text-lab/preview";
import wordGenerator from "@side-bits/sidequest-word-generator/project.config";
import { WordGeneratorPreview } from "@side-bits/sidequest-word-generator/preview";
import { collections } from "@/content/collections";

export interface RegistryEntry {
  metadata: ProjectMetadata;
  /** Card illustration, used when `metadata.preview.kind` is not `screenshot`. */
  Preview?: ComponentType;
}

/**
 * The single source of truth for which projects exist. Explicit static imports
 * keep the build deterministic and auditable (spec section 4.5). To add a
 * project, create its package, add it to apps/web/package.json, add one
 * entry here and one loader in project-apps.ts (or private-project-apps.ts
 * for a project with `visibility: "private"`).
 *
 * Only metadata and card previews live here, because the site header imports
 * this module on every page. The interactive apps are in project-apps.ts.
 */
const entries: RegistryEntry[] = [
  {
    metadata: jsonFixer,
    Preview: JsonFixerPreview,
  },
  {
    metadata: tinyTextLab,
    Preview: TinyTextLabPreview,
  },
  {
    metadata: randomTopicGenerator,
    Preview: RandomTopicGeneratorPreview,
  },
  {
    metadata: diceRoller,
    Preview: DiceRollerPreview,
  },
  {
    metadata: wordGenerator,
    Preview: WordGeneratorPreview,
  },
  {
    metadata: hiddenNotes,
    Preview: HiddenNotesPreview,
  },
];

// Fail the build (and every test) on an invalid registry rather than shipping it.
const problems = validateRegistry(
  entries.map((entry) => entry.metadata),
  collections,
);
for (const entry of entries) {
  if (entry.metadata.preview.kind !== "screenshot" && !entry.Preview) {
    problems.push(`Project "${entry.metadata.slug}": needs a Preview component.`);
  }
}
if (problems.length > 0) {
  throw new Error(`Invalid project registry:\n- ${problems.join("\n- ")}`);
}

const bySlug = new Map(entries.map((entry) => [entry.metadata.slug, entry]));

export function getAllEntries(): RegistryEntry[] {
  return entries;
}

export function getEntry(slug: string): RegistryEntry | undefined {
  return bySlug.get(slug);
}

/** Entries served at /projects/<slug>. Private ones live at /private/<slug> instead. */
export function getPublicEntries(): RegistryEntry[] {
  return entries.filter((entry) => !isPrivateProject(entry.metadata));
}

/** The registry entry for a public project, or undefined for unknown and private slugs. */
export function getPublicEntry(slug: string): RegistryEntry | undefined {
  const entry = bySlug.get(slug);
  return entry && !isPrivateProject(entry.metadata) ? entry : undefined;
}

/** The registry entry for a private project, or undefined for unknown and public slugs. */
export function getPrivateEntry(slug: string): RegistryEntry | undefined {
  const entry = bySlug.get(slug);
  return entry && isPrivateProject(entry.metadata) ? entry : undefined;
}

/** Projects shown in listings, search and the sitemap: public ones that are not retired. */
export function getVisibleProjects(): ProjectMetadata[] {
  return getPublicEntries()
    .map((entry) => entry.metadata)
    .filter((project) => project.status !== "retired");
}

/** Private projects for the password-protected /private listing: not retired. */
export function getPrivateProjects(): ProjectMetadata[] {
  return entries
    .map((entry) => entry.metadata)
    .filter((project) => isPrivateProject(project) && project.status !== "retired");
}

export function getFeaturedProjects(): ProjectMetadata[] {
  return getVisibleProjects().filter((project) => project.featured);
}

/** Newest first; ties keep registry order. */
export function getLatestProjects(limit: number): ProjectMetadata[] {
  return [...getVisibleProjects()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

export function projectPath(slug: string): string {
  return `/projects/${slug}`;
}

export function privateProjectPath(slug: string): string {
  return `/private/${slug}`;
}

/** The password-protected listing of every private project. */
export const PRIVATE_INDEX_PATH = "/private";

/** Where a project's page lives, public or private. */
export function projectHref(project: ProjectMetadata): string {
  return isPrivateProject(project) ? privateProjectPath(project.slug) : projectPath(project.slug);
}

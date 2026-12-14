import { describe, expect, it } from "vitest";
import { isPrivateProject } from "@side-bits/project-contract";
import { privateProjectAppLoaders } from "../private-project-apps";
import { projectAppLoaders } from "../project-apps";
import {
  getAllEntries,
  getEntry,
  getLatestProjects,
  getPrivateEntry,
  getPrivateProjects,
  getPublicEntries,
  getPublicEntry,
  getVisibleProjects,
} from "../registry";

const loaderFor = (slug: string) => projectAppLoaders[slug] ?? privateProjectAppLoaders[slug];

describe("project registry", () => {
  it("has at least one project", () => {
    expect(getAllEntries().length).toBeGreaterThan(0);
  });

  it.each(getAllEntries().map((entry) => [entry.metadata.slug, entry] as const))(
    "%s resolves to a valid entry point",
    async (_slug, entry) => {
      const App = await loaderFor(entry.metadata.slug)!();
      expect(typeof App).toBe("function");
      if (entry.metadata.preview.kind !== "screenshot")
        expect(typeof entry.Preview).toBe("function");
    },
  );

  it("has exactly one app loader per registered project, private ones kept apart", () => {
    const slugsWhere = (privateOnly: boolean) =>
      getAllEntries()
        .filter((entry) => isPrivateProject(entry.metadata) === privateOnly)
        .map((entry) => entry.metadata.slug)
        .sort();
    expect(Object.keys(projectAppLoaders).sort()).toEqual(slugsWhere(false));
    expect(Object.keys(privateProjectAppLoaders).sort()).toEqual(slugsWhere(true));
  });

  it("lists only private projects on the private listing", () => {
    expect(getPrivateProjects().every(isPrivateProject)).toBe(true);
  });

  it("keeps private projects out of listings and the public route", () => {
    const privateSlugs = getAllEntries()
      .filter((entry) => isPrivateProject(entry.metadata))
      .map((entry) => entry.metadata.slug);
    expect(privateSlugs.length).toBeGreaterThan(0);
    for (const slug of privateSlugs) {
      expect(getVisibleProjects().some((project) => project.slug === slug)).toBe(false);
      expect(getPublicEntries().some((entry) => entry.metadata.slug === slug)).toBe(false);
      expect(getPublicEntry(slug)).toBeUndefined();
      expect(getPrivateEntry(slug)).toBe(getEntry(slug));
      expect(getPrivateProjects().some((project) => project.slug === slug)).toBe(true);
    }
  });

  it("looks projects up by slug, not title", () => {
    const [first] = getAllEntries();
    expect(getEntry(first!.metadata.slug)).toBe(first);
    expect(getEntry(first!.metadata.title)).toBeUndefined();
    expect(getEntry("does-not-exist")).toBeUndefined();
  });

  it("keeps retired projects out of listings", () => {
    expect(getVisibleProjects().every((project) => project.status !== "retired")).toBe(true);
  });

  it("orders latest projects newest first", () => {
    const dates = getLatestProjects(10).map((project) => project.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});

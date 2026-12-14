import type { ProjectMetadata } from "@side-bits/project-contract";

/** Temporary placeholder used to try out private projects. Safe to delete. */
const metadata = {
  slug: "hidden-notes",
  title: "Hidden Notes",
  description: "A placeholder private project with some random text in it.",
  summary:
    "Hidden Notes is a stand-in for a private tool. It only shows a few paragraphs of random text, so the password gate has something to protect.",
  instructions: ["Read the text.", "That's it. There is nothing else to do here."],
  dataHandling: "Nothing is entered, stored or sent. The text is part of the page.",
  tags: ["placeholder", "private"],
  collectionSlugs: [],
  status: "experimental",
  visibility: "private",
  createdAt: "2026-12-14",
  updatedAt: "2026-12-14",
  preview: {
    kind: "illustration",
    alt: "A folded note with a small padlock.",
  },
} satisfies ProjectMetadata;

export default metadata;

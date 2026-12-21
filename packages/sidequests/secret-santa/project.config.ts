import type { ProjectMetadata } from "@side-bits/project-contract";

const metadata = {
  slug: "secret-santa",
  title: "Virtual Secret Santa",
  description:
    "Our team's Christmas week: festive profiles, mystery matches, anonymous gifts and a live reveal.",
  summary:
    "A private Christmas village for one team's Secret Santa week. Colleagues log in with details from HR, build a festive profile, get a secret match, send anonymous link gifts and find out who their Santa was at a live reveal.",
  instructions: [
    "Open the Christmas village and log in with the email and password HR gave you.",
    "Build your profile: an avatar, a few photos and a little about yourself.",
    "Open your envelope on assignment day and prepare your gift.",
    "Join the live reveal on Thursday.",
  ],
  dataHandling:
    "This one is different from the rest of Side-bits: it needs an account. Your name, profile, photos and gifts are stored on the event's server so colleagues can see them; your email is visible only to HR. Everything is deleted after the event.",
  tags: ["christmas", "secret-santa", "team", "event"],
  collectionSlugs: ["just-for-fun"],
  status: "live",
  createdAt: "2026-12-20",
  updatedAt: "2026-12-20",
  preview: {
    kind: "illustration",
    alt: "A Christmas tree with three wrapped gifts beneath it.",
  },
} satisfies ProjectMetadata;

export default metadata;

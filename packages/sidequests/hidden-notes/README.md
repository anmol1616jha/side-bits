# Hidden Notes

A temporary placeholder for trying out private projects. It shows a few paragraphs of random text and nothing else. Delete it once a real private tool exists.

Package: `@side-bits/sidequest-hidden-notes` · Route: `/private/hidden-notes` (password required)

## Entry points

| Import                                             | Contents                                    |
| -------------------------------------------------- | ------------------------------------------- |
| `@side-bits/sidequest-hidden-notes`                | `HiddenNotesApp`, the page content          |
| `@side-bits/sidequest-hidden-notes/project.config` | Registry metadata (plain data)              |
| `@side-bits/sidequest-hidden-notes/preview`        | `HiddenNotesPreview`, the card illustration |

## Dependencies

- `@side-bits/project-contract` for the `ProjectMetadata` type.
- React and React DOM (peer dependencies, provided by the host app).

No network access, environment variables, secrets or stored data.

# Virtual Secret Santa

A private, desktop-only Christmas event for one team: festive profiles, a secret assignment, anonymous link
gifts and an HR-run live reveal. Built from `virtual_secret_santa_development_spec.md`.

Package: `@side-bits/sidequest-secret-santa` · Card route: `/projects/secret-santa` · Event: `/santa`

Unlike other side-bits, this one has accounts and a backend. It is made of four pieces, kept separate so the
whole thing can be removed cleanly after the event:

| Piece                                   | What it is                                                          |
| --------------------------------------- | ------------------------------------------------------------------- |
| `packages/sidequests/secret-santa`      | This package: the side-bits card and a link into `/santa`           |
| `apps/web/src/app/(santa)`, `src/santa` | The event pages: own layout, login, profiles, HR desk               |
| `apps/santa-api`                        | Express + MongoDB API, deployed separately (Render)                 |
| `packages/santa-shared`                 | Validation, event-state rules and time helpers shared by both sides |

See `apps/santa-api/README.md` for setup and deployment.

## Removing it after the event

1. Delete `apps/santa-api`, `packages/santa-shared`, `packages/sidequests/secret-santa`,
   `apps/web/src/santa` and `apps/web/src/app/(santa)`.
2. Remove `@side-bits/santa-shared` and `@side-bits/sidequest-secret-santa` from `apps/web/package.json`, the
   registry entry in `apps/web/src/lib/registry.ts` and the loader in `apps/web/src/lib/project-apps.ts`.
3. Remove the Santa lines from `apps/web/next.config.ts` and `apps/web/.env.example`, then `yarn install`.

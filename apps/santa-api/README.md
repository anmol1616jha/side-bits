# Secret Santa API

Express + MongoDB backend for Virtual Secret Santa (`/santa` on the site). Node 22.18+ runs the TypeScript
directly, so there is no build step.

## Run locally

```sh
# Without a database: in-memory MongoDB with demo accounts (all data lost on stop)
yarn workspace @side-bits/santa-api dev:memory
#   hr@example.com (HR) and user1..6@example.com; it prints a fresh password at start-up

# Against a real database
cp apps/santa-api/.env.example apps/santa-api/.env   # fill in MONGODB_URI
yarn workspace @side-bits/santa-api dev
```

The site needs `NEXT_PUBLIC_SANTA_API_URL=http://localhost:4000` in `apps/web/.env.local`.

```sh
yarn workspace @side-bits/santa-api test        # API tests (in-memory MongoDB)
yarn workspace @side-bits/santa-api typecheck
```

## Set up MongoDB Atlas (free)

1. Sign in at cloud.mongodb.com and create a project.
2. **Create a cluster** → **M0 Free**, pick a region close to Render's (for example AWS Mumbai or Singapore).
3. **Database Access** → add a database user with a generated password and the "Read and write to any
   database" role.
4. **Network Access** → add `0.0.0.0/0`. Render's free tier has no fixed outgoing IP, so the user/password
   is what protects the database.
5. **Connect** → **Drivers** → copy the `mongodb+srv://…` string, put the password in, and add the database
   name before the `?`, e.g. `…mongodb.net/secret-santa?retryWrites=true&w=majority`.

## Deploy to Render (free)

Everything runs on free plans, configured in [`render.yaml`](../../render.yaml) at the repository root:

| Piece                              | Render service        | Address                              |
| ---------------------------------- | --------------------- | ------------------------------------ |
| The whole site, including `/santa` | `side-bits` (static)  | `https://side-bits.anmol1616jha.com` |
| This API                           | `side-bits-santa-api` | `https://santa-api.anmol1616jha.com` |
| Database                           | MongoDB Atlas M0      | (connection string, never committed) |

The static site never sleeps. The API sleeps after ~15 minutes without traffic (see "Keeping it awake").

1. **Push** the branch named in `render.yaml` (`main`) to GitHub.
2. **Render → New → Blueprint** → connect the `side-bits` repository. Render reads `render.yaml` and
   creates both services. It asks once for `MONGODB_URI`: paste the Atlas string from above.
3. Wait for both deploys. Check `https://side-bits-santa-api.onrender.com/api/health` says `{"ok":true}`
   (the exact `.onrender.com` names are on each service's page).
4. **DNS** (where `anmol1616jha.com` is managed): add two CNAME records, then press **Verify** on each
   service's **Settings → Custom Domains**. Render issues HTTPS certificates by itself.

   | Type  | Name        | Points to                               |
   | ----- | ----------- | --------------------------------------- |
   | CNAME | `side-bits` | the static site's `….onrender.com` name |
   | CNAME | `santa-api` | the API's `….onrender.com` name         |

5. **Check** after DNS is live: open the site and a project page, log in at `/santa`, upload a photo, and
   look for CSP or CORS errors in the browser console. `curl -I https://side-bits.anmol1616jha.com/apple-icon`
   should say `content-type: image/png`.

Changing an address? `NEXT_PUBLIC_SANTA_API_URL` and `SITE_URL` are baked into the site at build time, and
`ALLOWED_ORIGINS` must list the site's origin: change them in `render.yaml` (a test checks they agree with the
security headers) and redeploy both.

### Create the first HR admin

From your machine, with `MONGODB_URI` for Atlas in `apps/santa-api/.env` (never commit it):

```sh
yarn workspace @side-bits/santa-api create-admin hr@company.com "HR Team"
# add --participates if this person is also in the gift exchange
```

It prints a password once. Log in at `/santa/login`, open **North Pole Control** (the HR desk) **→ Add people**, paste the team list and
hand out the passwords it shows. Running the command again for the same email resets that admin's password.

### Drawing names (Monday evening or Tuesday morning)

1. Make sure everyone is added and **In exchange** is ticked only for people taking part (HR staff who are
   only running the event: untick).
2. **North Pole Control → Draw & gifts → Draw names.** It draws one random loop (nobody gets themselves, no
   two-person swaps), checks it and saves it once. Envelopes open at **Secret Santa assignments revealed**
   in Event settings.
3. Added someone too late? **Undo draw** works only until the first envelope is opened or gift is sent.

HR never sees who is gifting whom. **Santa progress** shows, per Santa, whether they opened their envelope
and wrapped their main gift (no times). **Check gift links** lists every gift's link and message without
names or times; **Link broken** sends a private note to that gift's sender only.

### Thursday: the live reveal

1. **Rehearse first** (any day before): North Pole Control → Event settings → pin the phase to "The live reveal is
   on", run one or two people in the **Christmas Theatre**, then **undo the pin**. Rehearsal reveals are real, so
   clear them afterwards: `yarn workspace @side-bits/santa-api reset-reveal --yes` (with the Atlas
   `MONGODB_URI` in `.env`). It wraps every gift again and clears the stage; nothing else changes.
2. At 11:15 the stage opens. Share the **Christmas Theatre** stage on the call and press **Full screen** (it covers
   the lineup and the stage).
3. **The lineup:** press **Lucky draw** to pick someone not yet revealed, or click a person. Then **Take them
   to the stage**. Revealed people are greyed out; click one to look at their gifts again.
4. **The stage:** press **→** or **Space** (or the big button) to move the show along. Each sender's gifts
   form one card: open it, let the room guess, then reveal who sent it. **Show** on a gift previews it in the
   page; **Open site** opens it in a new tab. **HR peek** lists every sender for HR's eyes only (stop sharing
   first). **Reveal later** puts the person back in the pool and keeps anything already opened.
5. Every step is saved on the server. A refresh, a crash or a second HR window picks up exactly where it
   stopped. A second window refreshes every few seconds and can't swap the person on stage by accident.
6. At 12:30 everyone sees their own gifts in **Under My Tree**. At 14:00 the site becomes a read-only
   **Memory Lane** wall.

**After the event:** North Pole Control → Draw & gifts → Event archive → **Download JSON** (JSON of who gifted whom and every
message; available from the public reveal onwards). Then follow the removal steps in
`packages/sidequests/secret-santa/README.md`.

### Keeping it awake

Render's free service sleeps after 15 minutes without traffic and takes up to a minute to wake; the site
shows a "waking up" notice meanwhile. For the live reveal on Thursday, ping `/api/health` every 10 minutes
from a free uptime monitor (e.g. UptimeRobot or cron-job.org) from about 10:30 to 14:30, or open the site
a few minutes early.

## What it stores

Participants (email, name, password hash, profile, role), profile photos (in MongoDB, because Render's disk
is wiped on restart), login sessions (only a hash of each token; expired ones are removed automatically),
event settings and an HR activity log. Delete the Atlas cluster after the event to remove everything.

## Security notes

- Passwords: bcrypt. HR sees a generated password once, at creation or reset; people can change their own.
- Logins are limited to 10 failed attempts per email per 15 minutes (the office may share one IP).
- Login tokens travel in the `Authorization` header, not cookies: the site and the API are different
  origins, and a header needs no cross-origin cookie setup (it also keeps working on `.onrender.com`
  addresses, which are separate sites). The token is kept in `localStorage`.
- Roles always come from the database. Participant responses never include other people's emails.
- Photos are checked by their actual bytes (JPEG/PNG/WebP only) and are served only to logged-in users.
- Gift previews on the reveal stage: the API fetches an opened gift's page (HR only, during the
  live reveal) to read its preview details and whether it allows frames. It never connects to
  private, loopback or cloud-metadata addresses (each address is checked after DNS), uses only
  the default ports, follows at most 4 redirects, and stops after 5 seconds or 768 KB. Pictures
  come back inline, so the site's image policy stays `'self'`.

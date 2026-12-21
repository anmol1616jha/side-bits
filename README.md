# Side-bits

**Small projects. Side quests. Questionable priorities.**

## The idea

Side-bits is a little corner of the internet for things that didn't need to exist.

It's a public playground: a home for useful little tools, odd experiments and delightfully unnecessary websites, made because someone asked "what if?" Some will save you time. Others may steal three minutes. That's the arrangement.

Every project stands on its own. You can open one, understand it in a few seconds and use it without a manual. Together they read like one small publication rather than a pile of demos, with a shared look, a shared voice, and the same care for the person using it.

## What it stands for

- **Small on purpose.** Each project does one thing well and gets out of the way.
- **Honest.** Every project says what it does, how to use it, and what happens to anything you type into it. Experiments are labelled as experiments, and projects that stop being maintained are retired openly.
- **Private by default.** No accounts and no tracking. Projects run in your browser unless there's a clear reason not to, and if one ever needs to send data somewhere, it will say what, where and why first.
- **For everyone.** Built to be accessible: usable with a keyboard and a screen reader, in light or dark, on a phone or a big screen.
- **Playful, never at your expense.** The copy is allowed to be dry and a little mischievous, but instructions, errors and privacy notes are always plain and clear.

## Running it locally

You need **Node.js 22.22.2 or newer** and **Yarn 1** (classic). If you don't have Yarn, install it with `npm install -g yarn`.

```sh
# 1. Get the code
git clone https://github.com/anmol1616jha/side-bits.git
cd side-bits

# 2. Use the right Node version (if you use nvm)
nvm install
nvm use

# 3. Install dependencies
yarn install

# 4. Start the site
yarn dev
```

Then open [http://localhost:3000](http://localhost:3000).

### Production build

The site is a static export: `yarn build` writes plain files to `apps/web/out`, ready for any static host. To look at the build locally, serve that folder with any static file server, for example:

```sh
yarn build
npx serve apps/web/out
```

Security headers come from `apps/web/security-headers.ts`. `yarn dev` sends them itself; in production the host sends them (`render.yaml`, checked against that file by a test).

To build for a real domain, set `SITE_URL` first. It's used for canonical links, the sitemap and social previews. You can set it in your host's environment, or locally in `apps/web/.env.local` (copy `apps/web/.env.example`; Next.js reads env files from the app folder, not the repository root):

```sh
SITE_URL=https://example.com yarn build
```

### Useful commands

| Command                  | What it does                                 |
| ------------------------ | -------------------------------------------- |
| `yarn dev`               | Run the site locally with hot reload         |
| `yarn build`             | Build the static site into `apps/web/out`    |
| `yarn test`              | Run all tests                                |
| `yarn lint`              | Check code style and project boundaries      |
| `yarn typecheck`         | Check types across the whole repository      |
| `yarn format`            | Format everything with Prettier              |
| `yarn validate:projects` | Check that every project is set up correctly |

### Deploying

`render.yaml` deploys everything to Render's free plans: the site as a static site and the Secret Santa API as a web service (with MongoDB Atlas's free cluster). Step by step: [apps/santa-api/README.md](apps/santa-api/README.md#deploy-to-render-free).

### Troubleshooting

- **`yarn: command not found`:** run `npm install -g yarn`, then open a new terminal.
- **Errors mentioning the Node version:** check `node -v`. It must be 22.22.2 or newer (the test tools need it).
- **Port 3000 already in use:** run `yarn dev -p 3001` and open port 3001 instead.

## Under the hood

Next.js, TypeScript and Tailwind CSS, organised as a monorepo with Yarn workspaces. The website lives in `apps/web`, shared building blocks in `packages/`, and each project is its own package in `packages/sidequests/`. Each project folder has a README explaining how it works.

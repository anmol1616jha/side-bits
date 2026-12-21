import { readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { NOINDEX, securityHeaders } from "./security-headers.ts";

const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  dependencies: Record<string, string>;
};

// Workspace packages ship TypeScript source; Next compiles them with the app.
// Derived from package.json so adding a sidequest needs no edit here.
const workspacePackages = Object.keys(manifest.dependencies).filter((name) =>
  name.startsWith("@side-bits/"),
);

const isDev = process.env.NODE_ENV === "development";

/**
 * Virtual Secret Santa talks to its own API (apps/santa-api). Its origin is public config, not a
 * secret, and has to be allowed for fetch() under the Content Security Policy.
 */
function originOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).origin;
  } catch {
    throw new Error(`NEXT_PUBLIC_SANTA_API_URL is not a valid URL: ${url}`);
  }
}
const santaApiOrigin = originOf(process.env.NEXT_PUBLIC_SANTA_API_URL);

/**
 * Production is a static export (plain files in `out/`, served by Render's static hosting), so
 * there is no Next server to send headers: the host sends them (render.yaml). `next dev` still
 * sends the same headers itself, so the policy is exercised while developing.
 */
const nextConfig: NextConfig = {
  transpilePackages: workspacePackages,
  poweredByHeader: false,
  // Each page becomes `page/index.html`, which any static host serves at `/page/`.
  trailingSlash: true,
  ...(isDev
    ? {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: securityHeaders({ apiOrigin: santaApiOrigin, dev: true }),
            },
            { source: "/santa/:path*", headers: [NOINDEX] },
            { source: "/santa", headers: [NOINDEX] },
          ];
        },
      }
    : {
        output: "export" as const,
        // No image server in a static export; images are served as they are.
        images: { unoptimized: true },
      }),
};

export default nextConfig;

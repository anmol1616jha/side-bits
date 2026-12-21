/**
 * The site's security headers, in one place. `next dev` sends them from next.config.ts; the
 * production site is a static export, so the host sends them instead (see render.yaml at the
 * repository root). A test checks that render.yaml matches `productionHeaders`.
 */

export interface Header {
  key: string;
  value: string;
}

/**
 * Pages are statically generated, so per-request nonces aren't available and
 * Next's inline hydration scripts (and the theme script) need 'unsafe-inline'.
 * The policy still blocks third-party scripts, plugins, being framed and form posts
 * elsewhere. Styles allow inline for React style attributes and Next.js internals.
 * If a project ever renders untrusted HTML, revisit this with nonces.
 */
export function contentSecurityPolicy({
  apiOrigin,
  dev,
}: {
  /** Origin of the Secret Santa API, allowed for fetch(); empty when not configured. */
  apiOrigin: string;
  dev: boolean;
}): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ""}${dev ? " ws:" : ""}`,
    // Gift previews on the Secret Santa stage show other https sites in a sandboxed frame.
    "frame-src https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function securityHeaders(options: { apiOrigin: string; dev: boolean }): Header[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    // Only takes effect over HTTPS; harmless locally.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  ];
}

/** The Secret Santa pages are for one company's staff; keep them out of search results. */
export const NOINDEX: Header = { key: "X-Robots-Tag", value: "noindex, nofollow" };

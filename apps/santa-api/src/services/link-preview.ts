import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import zlib from "node:zlib";
import type { LinkPreview } from "@side-bits/santa-shared";

/**
 * Link previews for the reveal stage, built on the server the way chat apps "unfurl" links.
 *
 * Most sites refuse to be shown in someone else's frame, and a browser can't tell that it was
 * refused. The server can: it reads the page's X-Frame-Options and CSP frame-ancestors headers.
 * It also reads the page's Open Graph tags (title, description, picture), so a site that won't be
 * framed still gets a rich card. Pictures come back inline as data URLs, so the site's strict
 * image policy stays as it is and hotlink-protected images still show.
 *
 * Every request is guarded against reaching private networks (SSRF): only http(s) on the default
 * ports, and each address is checked at connect time, after DNS, so DNS rebinding can't slip past.
 */

const TIMEOUT_MS = 5000;
const MAX_HTML = 768 * 1024;
const MAX_IMAGE = 2 * 1024 * 1024;
const MAX_ICON = 128 * 1024;
const MAX_REDIRECTS = 4;
const USER_AGENT = "Mozilla/5.0 (compatible; SecretSantaLinkPreview/1.0)";
const IMAGE_TYPES = /^image\/(png|jpe?g|gif|webp|avif|x-icon|vnd\.microsoft\.icon)$/;

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, bits, "ipv4");
}
for (const [net, bits] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:db8::", 32],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(net, bits, "ipv6");
}

/** True for loopback, private, link-local, cloud metadata and other non-public addresses. */
export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blocked.check(address, "ipv4");
  if (family === 6) {
    const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blocked.check(mapped[1]!, "ipv4");
    if (/^::ffff:/i.test(address)) return true;
    return blocked.check(address, "ipv6");
  }
  return true;
}

class PreviewError extends Error {}

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

/** DNS lookup that refuses names resolving to a non-public address. */
function safeLookup(hostname: string, options: { all?: boolean }, callback: LookupCallback) {
  dnsLookup(hostname, { all: true }, (err, addresses) => {
    if (err) return callback(err, "");
    if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
      return callback(new PreviewError(`Blocked address for ${hostname}`), "");
    }
    if (options.all) return callback(null, addresses);
    return callback(null, addresses[0]!.address, addresses[0]!.family);
  });
}

function checkUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new PreviewError("Bad scheme");
  if (url.port !== "" || url.username || url.password) throw new PreviewError("Bad URL");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && isBlockedAddress(host)) throw new PreviewError("Blocked address");
  return url;
}

interface Fetched {
  url: URL;
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

/** One GET, following a few redirects, decoding gzip/brotli, never reading past `maxBytes`. */
async function safeFetch(raw: string, maxBytes: number, accept: string): Promise<Fetched> {
  let url = checkUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await requestOnce(url, maxBytes, accept);
    const location = res.headers.location;
    if (res.status >= 300 && res.status < 400 && location) {
      url = checkUrl(new URL(location, url).toString());
      continue;
    }
    return res;
  }
  throw new PreviewError("Too many redirects");
}

function requestOnce(url: URL, maxBytes: number, accept: string): Promise<Fetched> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup: safeLookup as never,
        timeout: TIMEOUT_MS,
        headers: {
          "user-agent": USER_AGENT,
          accept,
          "accept-language": "en-IN,en;q=0.9",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          resolve({ url, status, headers: res.headers, body: Buffer.alloc(0) });
          return;
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          encoding === "gzip"
            ? res.pipe(zlib.createGunzip())
            : encoding === "deflate"
              ? res.pipe(zlib.createInflate())
              : encoding === "br"
                ? res.pipe(zlib.createBrotliDecompress())
                : res;
        const chunks: Buffer[] = [];
        let size = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve({ url, status, headers: res.headers, body: Buffer.concat(chunks) });
        };
        stream.on("data", (chunk: Buffer) => {
          if (done) return;
          size += chunk.length;
          // Enough for the <head> of a page; a picture that big is simply skipped.
          if (size > maxBytes) {
            chunks.push(chunk.subarray(0, Math.max(0, chunk.length - (size - maxBytes))));
            res.destroy();
            if (accept.startsWith("image")) {
              done = true;
              reject(new PreviewError("Too large"));
            } else finish();
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", finish);
        stream.on("error", (err) => (done ? undefined : ((done = true), reject(err))));
      },
    );
    // `timeout` only catches a silent socket; this caps the whole request, slow drips included.
    const timer = setTimeout(() => req.destroy(new PreviewError("Timed out")), TIMEOUT_MS * 1.5);
    req.on("close", () => clearTimeout(timer));
    req.on("timeout", () => req.destroy(new PreviewError("Timed out")));
    req.on("error", reject);
  });
}

// ---------- reading the page ----------

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#39": "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n =
        code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

function attributes(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    out[m[1]!.toLowerCase()] = decodeEntities(m[3] ?? m[4] ?? m[5] ?? "");
  }
  return out;
}

const clean = (text: string | undefined, max: number) => {
  const value = text?.replace(/\s+/g, " ").trim();
  if (!value) return null;
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
};

export interface PageMeta {
  title: string | null;
  description: string | null;
  siteName: string | null;
  image: string | null;
  icon: string | null;
}

/** Open Graph / Twitter card / plain HTML details from a page's markup. */
export function readMeta(html: string, base: URL): PageMeta {
  const head = html.slice(0, MAX_HTML);
  const meta = new Map<string, string>();
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const key = (a.property ?? a.name ?? a.itemprop)?.toLowerCase();
    if (key && a.content && !meta.has(key)) meta.set(key, a.content);
  }
  let icon: string | null = null;
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = attributes(m[0]);
    const rel = a.rel?.toLowerCase() ?? "";
    if (a.href && /(^|\s)(apple-touch-icon|icon|shortcut icon)(\s|$)/.test(rel)) {
      // Prefer the big touch icon; otherwise the first icon listed.
      if (!icon || rel.includes("apple-touch-icon")) icon = a.href;
    }
  }
  const absolute = (href: string | null | undefined) => {
    if (!href) return null;
    try {
      const url = new URL(href, base);
      return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
    } catch {
      return null;
    }
  };
  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return {
    title: clean(
      meta.get("og:title") ?? meta.get("twitter:title") ?? (titleTag && decodeEntities(titleTag)),
      160,
    ),
    description: clean(
      meta.get("og:description") ?? meta.get("twitter:description") ?? meta.get("description"),
      320,
    ),
    siteName: clean(meta.get("og:site_name") ?? meta.get("application-name"), 60),
    image: absolute(
      meta.get("og:image:secure_url") ??
        meta.get("og:image") ??
        meta.get("og:image:url") ??
        meta.get("twitter:image") ??
        meta.get("twitter:image:src") ??
        meta.get("image"),
    ),
    icon: absolute(icon) ?? absolute("/favicon.ico"),
  };
}

const header = (headers: http.IncomingHttpHeaders, name: string) => {
  const value = headers[name];
  return Array.isArray(value) ? value.join(",") : (value ?? "");
};

/**
 * Whether the page lets our site show it in a frame. False when X-Frame-Options is set (DENY,
 * SAMEORIGIN or anything else browsers treat as a refusal) or when CSP frame-ancestors doesn't
 * name us, `*` or `https:`.
 */
export function allowsFraming(
  headers: http.IncomingHttpHeaders,
  siteOrigins: readonly string[],
): boolean {
  const xfo = header(headers, "x-frame-options").trim().toLowerCase();
  if (xfo && xfo !== "allowall") return false;
  for (const policy of header(headers, "content-security-policy").split(",")) {
    const directive = policy
      .split(";")
      .map((d) => d.trim().toLowerCase())
      .find((d) => d.startsWith("frame-ancestors"));
    if (!directive) continue;
    const sources = directive.split(/\s+/).slice(1);
    const ok = sources.some(
      (s) =>
        s === "*" ||
        s === "https:" ||
        siteOrigins.some((origin) => {
          const host = new URL(origin).host;
          return s === origin || s === host || (s.startsWith("*.") && host.endsWith(s.slice(1)));
        }),
    );
    if (!ok) return false;
  }
  return true;
}

function charsetOf(headers: http.IncomingHttpHeaders, body: Buffer): string {
  const fromHeader = header(headers, "content-type").match(/charset=([\w-]+)/i)?.[1];
  const fromMeta = body
    .subarray(0, 4096)
    .toString("latin1")
    .match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  return (fromHeader ?? fromMeta ?? "utf-8").toLowerCase();
}

function decodeHtml(headers: http.IncomingHttpHeaders, body: Buffer): string {
  try {
    return new TextDecoder(charsetOf(headers, body)).decode(body);
  } catch {
    return body.toString("utf8");
  }
}

async function inlineImage(url: string | null, maxBytes: number): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await safeFetch(url, maxBytes, "image/avif,image/webp,image/png,image/*;q=0.8");
    const type = header(res.headers, "content-type").split(";")[0]!.trim().toLowerCase();
    if (res.status !== 200 || !IMAGE_TYPES.test(type) || res.body.length === 0) return null;
    return `data:${type};base64,${res.body.toString("base64")}`;
  } catch {
    return null;
  }
}

const WALL_TITLE =
  /just a moment|attention required|access denied|robot check|are you a (human|robot)|captcha|security check|verify you are human|request blocked|pardon our interruption/i;

/** A "prove you're human" page standing in for the real one (it often comes back as a 200). */
export function isBotWall(html: string, meta: PageMeta): boolean {
  if (meta.title && WALL_TITLE.test(meta.title)) return true;
  // Challenge pages are small and mention a captcha; real pages are big or have Open Graph tags.
  return html.length < 60_000 && !meta.image && /captcha|challenge-platform/i.test(html);
}

async function buildPreview(raw: string, siteOrigins: readonly string[]): Promise<LinkPreview> {
  const empty: LinkPreview = {
    url: raw,
    frameable: null,
    title: null,
    description: null,
    siteName: null,
    image: null,
    icon: null,
  };
  let page: Fetched;
  try {
    page = await safeFetch(raw, MAX_HTML, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5");
  } catch {
    return empty;
  }
  const type = header(page.headers, "content-type").toLowerCase();
  // Only a real page says anything about framing. Bot walls (403, 429, 202 challenges, captcha
  // pages served with 200) don't: leave those to the browser and keep just the site's icon.
  const real = page.status === 200;
  const frameable = !real
    ? null
    : page.url.protocol === "https:" && allowsFraming(page.headers, siteOrigins);
  if (real && type.startsWith("image/")) {
    return { ...empty, frameable, image: await inlineImage(page.url.toString(), MAX_IMAGE) };
  }
  if (!type.includes("html")) return { ...empty, frameable };
  const html = decodeHtml(page.headers, page.body);
  const meta = readMeta(html, page.url);
  if (!real || isBotWall(html, meta)) {
    return { ...empty, icon: await inlineImage(meta.icon, MAX_ICON) };
  }
  const [image, icon] = await Promise.all([
    inlineImage(meta.image, MAX_IMAGE),
    inlineImage(meta.icon, MAX_ICON),
  ]);
  return {
    url: raw,
    frameable,
    title: meta.title,
    description: meta.description,
    siteName: meta.siteName ?? page.url.hostname.replace(/^www\./, ""),
    image,
    icon,
  };
}

// Previews are cached for a while, and two windows asking at once share one fetch.
const TTL_MS = 30 * 60 * 1000;
const MAX_CACHED = 150;
const cache = new Map<string, { at: number; value: Promise<LinkPreview> }>();

export function linkPreview(url: string, siteOrigins: readonly string[]): Promise<LinkPreview> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = buildPreview(url, siteOrigins);
  cache.delete(url);
  cache.set(url, { at: Date.now(), value });
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return value;
}

export function clearLinkPreviewCache() {
  cache.clear();
}

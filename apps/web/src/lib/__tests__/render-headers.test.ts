// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NOINDEX, securityHeaders } from "../../../security-headers";

const blueprint = readFileSync(new URL("../../../../../render.yaml", import.meta.url), "utf8");

/** The static site's header rules from render.yaml, as `path name: value` lines. */
function blueprintHeaders(): string[] {
  const rule = /- path: (\S+)\n\s+name: (\S+)\n\s+value: "([^"]*)"/g;
  return [...blueprint.matchAll(rule)].map(([, path, name, value]) => `${path} ${name}: ${value}`);
}

function envValue(key: string): string {
  const match = blueprint.match(new RegExp(`- key: ${key}\\n\\s+value: (\\S+)`));
  if (!match) throw new Error(`${key} is missing from render.yaml`);
  return match[1]!;
}

describe("render.yaml", () => {
  it("sends the same security headers as next dev, for the API the site is built against", () => {
    const apiOrigin = new URL(envValue("NEXT_PUBLIC_SANTA_API_URL")).origin;
    const expected = [
      ...securityHeaders({ apiOrigin, dev: false }).map((h) => `/* ${h.key}: ${h.value}`),
      `/santa/* ${NOINDEX.key}: ${NOINDEX.value}`,
    ];
    const actual = blueprintHeaders().filter((line) => !line.includes(" Content-Type: "));
    expect(actual).toEqual(expected);
  });

  it("lets the site call the API: the API allows the site's origin", () => {
    expect(envValue("ALLOWED_ORIGINS")).toBe(new URL(envValue("SITE_URL")).origin);
  });
});

// Data lives in data/custom-domains.json; edit that file, not this one.
//
// Fully automatic discovery is not possible: the platform APIs
// (e.g. api.nicochannel.jp/fc/content_providers/channels) only list
// their own platform's channels, so custom domains like
// uise-official.com never appear there, and finding them by search /
// crawling would be incomplete and unreliable. The list has to live
// somewhere — this JSON file is that somewhere.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export function parseCustomDomains(raw: unknown): string[] {
  if (!Array.isArray(raw)) {
    throw new Error("data/custom-domains.json must contain a JSON array of domain URLs");
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") {
      console.warn(`[CustomDomains] Ignoring non-string entry: ${JSON.stringify(entry)}`);
      continue;
    }
    const url = entry.trim().replace(/\/+$/, "");
    if (!url || url.includes("_")) {
      console.warn(`[CustomDomains] Ignoring placeholder/blank entry: ${JSON.stringify(entry)}`);
      continue;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:") throw new Error("not https");
    } catch {
      console.warn(`[CustomDomains] Ignoring invalid URL: ${JSON.stringify(entry)}`);
      continue;
    }
    if (seen.has(url)) {
      console.warn(`[CustomDomains] Ignoring duplicate: ${url}`);
      continue;
    }
    seen.add(url);
    out.push(url);
  }
  return out;
}

const here = dirname(fileURLToPath(import.meta.url));
const jsonPath = join(here, "..", "..", "data", "custom-domains.json");

export const CUSTOM_DOMAINS: string[] = parseCustomDomains(
  JSON.parse(readFileSync(jsonPath, "utf-8")) as unknown,
);

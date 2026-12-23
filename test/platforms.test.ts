import { test } from "node:test";
import assert from "node:assert/strict";
import { CUSTOM_PLATFORM, PLATFORMS, getPlatformForHost } from "../src/data/platforms.ts";
import { DEFAULT_HIDDEN_IDS } from "../src/data/default-hidden-ids.ts";
import { CUSTOM_DOMAINS, parseCustomDomains } from "../src/data/custom-domains.ts";

test("platforms: slugs and domains are unique", () => {
  assert.equal(new Set(PLATFORMS.map((p) => p.slug)).size, PLATFORMS.length);
  assert.equal(new Set(PLATFORMS.map((p) => p.domain)).size, PLATFORMS.length);
  assert.equal(PLATFORMS.length, 8);
});

test("platforms: exact-hostname lookup", () => {
  assert.equal(getPlatformForHost("nicochannel.jp")?.slug, "nicoplus");
  assert.equal(getPlatformForHost("sheeta.jp")?.label, "Sheeta");
  assert.equal(getPlatformForHost("bayfm-channel.jp")?.color, "#000080");
  // Bayfm's tag is gold, not its navy brand colour.
  assert.equal(getPlatformForHost("bayfm-channel.jp")?.tagColor, "#ffd700");
  assert.equal(getPlatformForHost("example.com"), undefined);
  assert.equal(getPlatformForHost("api.sheeta.jp"), undefined);
});

test("platforms: every filter slug has a tag colour", () => {
  const tagColors = new Map([
    ...PLATFORMS.map((p) => [p.slug, p.tagColor] as const),
    [CUSTOM_PLATFORM.slug, CUSTOM_PLATFORM.tagColor],
  ]);
  for (const slug of ["nicoplus", "sheeta", "qlover", "sapocia", "audee", "bayfm", "tunku", "stardust", "custom"]) {
    assert.ok(tagColors.get(slug), `missing tag colour for ${slug}`);
  }
});

test("default hidden ids: positive integers, sorted and unique", () => {
  assert.ok(DEFAULT_HIDDEN_IDS.every((id) => Number.isInteger(id) && id > 0));
  assert.equal(new Set(DEFAULT_HIDDEN_IDS).size, DEFAULT_HIDDEN_IDS.length);
  assert.deepEqual(DEFAULT_HIDDEN_IDS, [...DEFAULT_HIDDEN_IDS].sort((a, b) => a - b));
});

test("custom domains: unique https URLs, no placeholders, no trailing slash", async () => {
  assert.equal(new Set(CUSTOM_DOMAINS).size, CUSTOM_DOMAINS.length);
  for (const d of CUSTOM_DOMAINS) {
    assert.ok(!d.includes("_"), `placeholder left in list: ${d}`);
    assert.ok(!d.endsWith("/"), `trailing slash: ${d}`);
    const url = new URL(d);
    assert.equal(url.protocol, "https:");
  }
  const { readFile } = await import("node:fs/promises");
  const fromJson = JSON.parse(
    await readFile(new URL("../data/custom-domains.json", import.meta.url), "utf-8"),
  ) as unknown;
  assert.deepEqual(CUSTOM_DOMAINS, fromJson);
});

test("custom domains: loader drops duplicates, placeholders and bad URLs", () => {
  assert.deepEqual(
    parseCustomDomains([
      "https://example.com/",
      "https://example.com",
      "_______________",
      "not a url",
      "http://insecure.example.com",
      42,
      "https://ok.example.com",
    ]),
    ["https://example.com", "https://ok.example.com"],
  );
  assert.throws(() => parseCustomDomains({}), /JSON array/);
});

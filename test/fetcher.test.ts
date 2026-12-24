import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fetchChannels } from "../src/fetcher/index.ts";
import type { FetchLike } from "../src/fetcher/api.ts";

async function tmpDataFile(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "nico-plus-test-"));
  return join(dir, "channels.json");
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status });
}

function stubFetch(handler: (url: string) => Response | Promise<Response>): FetchLike {
  return (url: string) => Promise.resolve(handler(url));
}

const API = "https://api.example.com";
const PROVIDERS = {
  data: {
    content_providers: [
      { id: 1, domain: "https://a.example.com", fanclub_site: { id: 10 } },
      { id: 2, domain: "https://b.example.com", fanclub_site: { id: 20 } },
    ],
  },
};

function detailPayload(id: number, name: string): unknown {
  return {
    data: {
      fanclub_site: {
        fanclub_site_name: name,
        fanclub_code: `code${id}`,
        description: `desc ${id}`,
      },
    },
  };
}

test("fetchChannels: API providers become channels with details", async () => {
  const dataFile = await tmpDataFile();
  const fetchFn = stubFetch((url) => {
    if (url === `${API}/fc/content_providers/channels`) return jsonResponse(PROVIDERS);
    if (url.endsWith("/fanclub_sites/10/page_base_info")) return jsonResponse(detailPayload(1, "Chan One"));
    if (url.endsWith("/fanclub_sites/20/page_base_info")) return jsonResponse(detailPayload(2, "Chan Two"));
    throw new Error(`unexpected URL: ${url}`);
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [API],
    customDomains: [],
    batchDelayMs: 0,
  });
  assert.equal(channels.length, 2);
  assert.equal(channels[0].id, 1);
  assert.equal(channels[0].name, "Chan One");
  assert.equal(channels[0].url, "https://a.example.com");
  assert.equal(channels[0].generate, true);
  assert.equal(channels[0].raw?.fanclub_code, "code1");
  assert.equal(channels[1].name, "Chan Two");
  const saved = JSON.parse(await readFile(dataFile, "utf-8")) as unknown[];
  assert.equal(saved.length, 2);
});

test("fetchChannels: second run reuses the cache and skips detail fetches", async () => {
  const dataFile = await tmpDataFile();
  let detailCalls = 0;
  const fetchFn = stubFetch((url) => {
    if (url === `${API}/fc/content_providers/channels`) return jsonResponse(PROVIDERS);
    detailCalls++;
    if (url.endsWith("/fanclub_sites/10/page_base_info")) return jsonResponse(detailPayload(1, "Chan One"));
    return jsonResponse(detailPayload(2, "Chan Two"));
  });
  // 2026-12-24 is revalidation slice 0, so ids 1 and 2 are not due.
  const opts = { fetchFn, dataFile, apiSources: [API], customDomains: [], batchDelayMs: 0, today: new Date(2026, 11, 24) };
  await fetchChannels(opts);
  assert.equal(detailCalls, 2);
  detailCalls = 0;
  const second = await fetchChannels(opts);
  assert.equal(detailCalls, 0);
  assert.equal(second.length, 2);
  assert.equal(second[0].name, "Chan One");
});

test("fetchChannels: failed detail fetch becomes a 取得失敗 entry, others continue", async () => {
  const dataFile = await tmpDataFile();
  const fetchFn = stubFetch((url) => {
    if (url === `${API}/fc/content_providers/channels`) return jsonResponse(PROVIDERS);
    if (url.endsWith("/fanclub_sites/10/page_base_info")) return jsonResponse(detailPayload(1, "Chan One"));
    return jsonResponse({ error: "boom" }, 500);
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [API],
    customDomains: [],
    batchDelayMs: 0,
  });
  assert.equal(channels.length, 2);
  assert.equal(channels[1].name, "取得失敗");
  assert.equal(channels[1].generate, false);
});

test("fetchChannels: API error aborts and leaves the cache untouched", async () => {
  const dataFile = await tmpDataFile();
  const seed = [{ id: 1, name: "Cached", url: "https://a.example.com", raw: {}, generate: true }];
  const { writeFile } = await import("node:fs/promises");
  await writeFile(dataFile, JSON.stringify(seed));
  const fetchFn = stubFetch(() => jsonResponse({ error: "boom" }, 500));
  await assert.rejects(
    fetchChannels({ fetchFn, dataFile, apiSources: [API], customDomains: [], batchDelayMs: 0 }),
    /HTTP 500/,
  );
  assert.deepEqual(JSON.parse(await readFile(dataFile, "utf-8")), seed);
});

test("fetchChannels: due cache entries are revalidated, failure keeps the cache", async () => {
  const dataFile = await tmpDataFile();
  let renamed = false;
  let failDetail = false;
  const fetchFn = stubFetch((url) => {
    if (url === `${API}/fc/content_providers/channels`) return jsonResponse(PROVIDERS);
    if (failDetail) return jsonResponse({ error: "boom" }, 500);
    if (url.endsWith("/fanclub_sites/10/page_base_info")) {
      return jsonResponse(detailPayload(1, renamed ? "Chan One Renamed" : "Chan One"));
    }
    return jsonResponse(detailPayload(2, "Chan Two"));
  });
  const base = { fetchFn, dataFile, apiSources: [API], customDomains: [], batchDelayMs: 0 };
  await fetchChannels({ ...base, today: new Date(2026, 11, 24) });
  // 2026-12-25 is slice 1: id 1 is due, id 2 is not.
  renamed = true;
  const second = await fetchChannels({ ...base, today: new Date(2026, 11, 25) });
  assert.equal(second[0].name, "Chan One Renamed");
  failDetail = true;
  const third = await fetchChannels({ ...base, today: new Date(2026, 11, 25) });
  assert.equal(third[0].name, "Chan One Renamed");
  assert.equal(third[0].generate, true);
});

test("fetchChannels: unsafe api_base_url is not followed", async () => {
  const dataFile = await tmpDataFile();
  const seen: string[] = [];
  const fetchFn = stubFetch((url) => {
    seen.push(url);
    if (url === "https://custom.example.com/site/settings.json") {
      return jsonResponse({ fanclub_site_id: 99, api_base_url: "http://169.254.169.254/latest" });
    }
    if (url === "https://api.custom.example.com/fc/fanclub_sites/99/page_base_info") {
      return jsonResponse(detailPayload(99, "Custom Chan"));
    }
    throw new Error(`unexpected URL: ${url}`);
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [],
    customDomains: ["https://custom.example.com"],
    batchDelayMs: 0,
  });
  assert.equal(channels[0].name, "Custom Chan");
  assert.ok(seen.every((u) => !u.includes("169.254")));
});

test("fetchChannels: custom domain resolved via settings.json", async () => {
  const dataFile = await tmpDataFile();
  const fetchFn = stubFetch((url) => {
    if (url === "https://custom.example.com/site/settings.json") {
      return jsonResponse({ fanclub_site_id: 99, api_base_url: "https://api.custom.example.com/fc/" });
    }
    if (url === "https://api.custom.example.com/fc/fanclub_sites/99/page_base_info") {
      return jsonResponse(detailPayload(99, "Custom Chan"));
    }
    throw new Error(`unexpected URL: ${url}`);
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [],
    customDomains: ["https://custom.example.com"],
    batchDelayMs: 0,
  });
  assert.equal(channels.length, 1);
  assert.equal(channels[0].name, "Custom Chan");
  assert.equal(channels[0].url, "https://custom.example.com");
});

test("fetchChannels: custom domain with failing settings.json is skipped", async () => {
  const dataFile = await tmpDataFile();
  const fetchFn = stubFetch((url) => {
    if (url.endsWith("/site/settings.json")) return jsonResponse({}, 404);
    throw new Error(`unexpected URL: ${url}`);
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [],
    customDomains: ["https://gone.example.com"],
    batchDelayMs: 0,
  });
  assert.deepEqual(channels, []);
});

test("fetchChannels: duplicate provider ids are deduped", async () => {
  const dataFile = await tmpDataFile();
  const dupProviders = {
    data: {
      content_providers: [
        { id: 1, domain: "https://a.example.com", fanclub_site: { id: 10 } },
        { id: 1, domain: "https://a.example.com", fanclub_site: { id: 10 } },
      ],
    },
  };
  const fetchFn = stubFetch((url) => {
    if (url === `${API}/fc/content_providers/channels`) return jsonResponse(dupProviders);
    return jsonResponse(detailPayload(1, "Chan One"));
  });
  const channels = await fetchChannels({
    fetchFn,
    dataFile,
    apiSources: [API],
    customDomains: [],
    batchDelayMs: 0,
  });
  assert.equal(channels.length, 1);
});

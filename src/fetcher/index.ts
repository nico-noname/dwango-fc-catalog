import { CONFIG } from "../config.ts";
import type { Channel, ContentProvider } from "../types.ts";
import { buildCacheMaps, dedupeById, diffChannels, loadCache, saveCache } from "./cache.ts";
import { fetchApiProviders, fetchProviderDetail } from "./api.ts";
import type { FetchLike } from "./api.ts";
import { resolveCustomDomain } from "./custom-domains.ts";

export interface FetchChannelsOptions {
  fetchFn?: FetchLike;
  dataFile?: string;
  apiSources?: readonly string[];
  customDomains?: readonly string[];
  batchSize?: number;
  batchDelayMs?: number;
  /** Day the run counts as, for the revalidation slice (tests). */
  today?: Date;
}

const BATCH_SIZE = 5;
const BATCH_DELAY_MS = 750;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchChannels(
  options: FetchChannelsOptions = {},
): Promise<Channel[]> {
  const fetchFn = options.fetchFn ?? fetch;
  const dataFile = options.dataFile ?? CONFIG.DATA_FILE;
  const apiSources = options.apiSources ?? CONFIG.API_SOURCES;
  const customDomains = options.customDomains ?? CONFIG.CUSTOM_DOMAINS;
  const batchSize = options.batchSize ?? BATCH_SIZE;
  const batchDelayMs = options.batchDelayMs ?? BATCH_DELAY_MS;

  const cached = await loadCache(dataFile);
  const { byId, byHost } = buildCacheMaps(cached);

  // Cached details were reused forever, so renames and image changes
  // never landed. Revalidate one seventh of the catalog per day
  // (id % 7 === today's slice); a failed revalidation keeps the
  // cached entry instead of dropping the card.
  const today = options.today ?? new Date();
  const slice =
    Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86_400_000) % 7;
  const due = (id: number): boolean => id % 7 === slice;

  const apiProvs = await fetchApiProviders(apiSources, fetchFn);
  const chans: Channel[] = [];
  const targets: { p: ContentProvider; fallback?: Channel }[] = [];
  for (const p of apiProvs) {
    const hit = byId.get(p.id);
    if (hit?.raw && !due(p.id)) {
      chans.push(hit);
    } else {
      targets.push({ p, fallback: hit?.raw ? hit : undefined });
    }
  }

  for (const domainInput of customDomains) {
    let host: string;
    try {
      host = new URL(domainInput).hostname;
    } catch {
      console.warn(`[Skip] Invalid custom domain URL: ${domainInput}`);
      continue;
    }
    const hit = byHost.get(host);
    if (hit?.raw && !due(hit.id)) {
      chans.push(hit);
      continue;
    }
    const target = await resolveCustomDomain(domainInput, fetchFn);
    if (target) {
      targets.push({ p: target, fallback: hit?.raw ? hit : undefined });
    } else if (hit?.raw) {
      chans.push(hit);
    }
  }

  // Fetch details in batches with a pause between them, so the run
  // doesn't hammer the platform APIs.
  for (let i = 0; i < targets.length; i += batchSize) {
    const chunk = targets.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      chunk.map(({ p }) => fetchProviderDetail(p, fetchFn)),
    );
    results.forEach((r, idx) => {
      if (r.status === "fulfilled") {
        chans.push(r.value);
      } else {
        const { p, fallback } = chunk[idx];
        console.warn(`[Fetch] Failed detail for id=${p.id} (${p.domain}):`, r.reason);
        chans.push(
          fallback ?? { id: p.id, name: "取得失敗", url: p.domain, generate: false },
        );
      }
    });
    if (i + batchSize < targets.length) await sleep(batchDelayMs);
  }

  const unique = dedupeById(chans);
  await saveCache(dataFile, unique);

  const { added, removed } = diffChannels(unique, cached);
  console.log("Fetched channels:", cached.length, "=>", unique.length);
  console.log("add:", added);
  console.log("sub:", removed);
  return unique;
}

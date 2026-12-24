// Failures are reported, not silently swallowed: the caller turns a
// failed detail fetch into a "取得失敗" channel entry.
import type { Channel, ContentProvider, FanclubSite } from "../types.ts";

export type FetchLike = (url: string) => Promise<Response>;

interface ProvidersResponse {
  data?: { content_providers?: ContentProvider[] };
}

interface PageBaseInfoResponse {
  data?: { fanclub_site?: FanclubSite };
}

// A failed provider list must abort the run: treating it as "no
// channels" would publish a catalog missing that platform and
// overwrite the cache without its entries. Throwing leaves the
// previous site and cache untouched; the next run retries.
async function fetchJson(url: string, fetchFn: FetchLike): Promise<unknown> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return (await res.json()) as unknown;
}

export async function fetchApiProviders(
  apiSources: readonly string[],
  fetchFn: FetchLike,
): Promise<ContentProvider[]> {
  const results = await Promise.all(
    apiSources.map((base) => fetchJson(`${base}/fc/content_providers/channels`, fetchFn)),
  );
  return results.flatMap((res, i) => {
    const providers = (res as ProvidersResponse)?.data?.content_providers;
    if (!Array.isArray(providers)) {
      throw new Error(`No content_providers array from ${apiSources[i]}`);
    }
    return providers;
  });
}

/**
 * An api_base_url/api_endpoint comes from a remote settings.json or
 * provider list, so only follow it when it is a plain https URL on a
 * public hostname (no credentials, IP literal, or localhost).
 */
export function isSafeApiBase(value: unknown): value is string {
  if (typeof value !== "string") return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    url.hostname !== "localhost" &&
    !/^[\d.]+$/.test(url.hostname) &&
    !url.hostname.includes(":")
  );
}

/**
 * Detail endpoint base URL for a provider: the api_endpoint from the
 * site's settings.json if present and safe, else https://api.<host>/fc.
 */
export function providerBaseUrl(p: ContentProvider): string {
  if (isSafeApiBase(p.api_endpoint)) return p.api_endpoint.replace(/\/$/, "");
  return `https://api.${new URL(p.domain).hostname}/fc`;
}

export async function fetchProviderDetail(
  p: ContentProvider,
  fetchFn: FetchLike,
): Promise<Channel> {
  const baseUrl = providerBaseUrl(p);
  const url = `${baseUrl}/fanclub_sites/${p.fanclub_site.id}/page_base_info`;
  let res: Response;
  try {
    res = await fetchFn(url);
  } catch (error) {
    throw new Error(`Network error fetching ${url}: ${String(error)}`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  const json = (await res.json()) as PageBaseInfoResponse;
  const site = json?.data?.fanclub_site;
  if (!site) throw new Error(`No fanclub_site in response from ${url}`);
  return {
    id: p.id,
    name: site.fanclub_site_name ?? "名称未設定",
    url: p.domain,
    raw: site,
    generate: true,
  };
}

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

async function fetchJson(url: string, fetchFn: FetchLike): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchFn(url);
  } catch (error) {
    console.warn(`[Fetch] Network error: ${url}`, error);
    return { data: { content_providers: [] } };
  }
  if (!res.ok) {
    console.warn(`[Fetch] HTTP ${res.status}: ${url}`);
    return { data: { content_providers: [] } };
  }
  try {
    return (await res.json()) as unknown;
  } catch {
    console.warn(`[Fetch] Invalid JSON: ${url}`);
    return { data: { content_providers: [] } };
  }
}

export async function fetchApiProviders(
  apiSources: readonly string[],
  fetchFn: FetchLike,
): Promise<ContentProvider[]> {
  const results = await Promise.all(
    apiSources.map((base) => fetchJson(`${base}/fc/content_providers/channels`, fetchFn)),
  );
  return results.flatMap((res) => (res as ProvidersResponse)?.data?.content_providers ?? []);
}

/**
 * Detail endpoint base URL for a provider: the api_endpoint from the
 * site's settings.json if present, else https://api.<host>/fc.
 */
export function providerBaseUrl(p: ContentProvider): string {
  if (p.api_endpoint) return p.api_endpoint.replace(/\/$/, "");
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

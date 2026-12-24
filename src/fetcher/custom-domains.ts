// Custom-domain resolution: a site that is not on the seven platforms
// exposes its fanclub_site_id and api_base_url at /site/settings.json.
import type { ContentProvider } from "../types.ts";
import { isSafeApiBase } from "./api.ts";
import type { FetchLike } from "./api.ts";

interface SiteSettings {
  fanclub_site_id?: unknown;
  api_base_url?: string;
}

export async function resolveCustomDomain(
  input: string,
  fetchFn: FetchLike,
): Promise<ContentProvider | null> {
  let host: string;
  try {
    host = new URL(input).hostname;
  } catch {
    console.warn(`[Skip] Invalid custom domain URL: ${input}`);
    return null;
  }
  let res: Response;
  try {
    res = await fetchFn(`https://${host}/site/settings.json`);
  } catch (error) {
    console.warn(`[Skip] Failed to resolve settings: ${host}`, error);
    return null;
  }
  if (!res.ok) {
    console.warn(`[Skip] settings.json HTTP ${res.status}: ${host}`);
    return null;
  }
  let settings: SiteSettings;
  try {
    settings = (await res.json()) as SiteSettings;
  } catch {
    console.warn(`[Skip] settings.json is not valid JSON: ${host}`);
    return null;
  }
  const id = Number(settings.fanclub_site_id);
  if (!Number.isFinite(id)) {
    console.warn(`[Skip] settings.json has no fanclub_site_id: ${host}`);
    return null;
  }
  return {
    id,
    domain: `https://${host}`,
    // Unsafe api_base_url is dropped; providerBaseUrl falls back to
    // https://api.<host>/fc instead of following it.
    api_endpoint: isSafeApiBase(settings.api_base_url) ? settings.api_base_url : undefined,
    fanclub_site: { id },
  };
}

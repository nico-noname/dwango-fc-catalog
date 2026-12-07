// The cache lets a run reuse the full site payload (`raw`) of channels
// it has already fetched, so only new channels need a detail request.
import { readFile, writeFile } from "node:fs/promises";
import type { Channel } from "../types.ts";

export async function loadCache(dataFile: string): Promise<Channel[]> {
  try {
    const raw = await readFile(dataFile, "utf-8");
    const json: unknown = JSON.parse(raw);
    return Array.isArray(json) ? (json as Channel[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.warn(`[Cache] Could not read ${dataFile}, starting empty:`, (error as Error).message);
    }
    return [];
  }
}

export async function saveCache(dataFile: string, channels: Channel[]): Promise<void> {
  await writeFile(dataFile, JSON.stringify(channels, null, 2));
}

export function buildCacheMaps(cached: Channel[]): {
  byId: Map<number, Channel>;
  byHost: Map<string, Channel>;
} {
  const byId = new Map(cached.map((c) => [c.id, c]));
  const byHost = new Map<string, Channel>();
  for (const c of cached) {
    try {
      byHost.set(new URL(c.url).hostname, c);
    } catch {
      // Unparsable URL: cannot be matched by hostname.
    }
  }
  return { byId, byHost };
}

export function diffChannels(next: Channel[], prev: Channel[]): {
  added: readonly (readonly [number, string])[];
  removed: readonly (readonly [number, string])[];
} {
  const added = next
    .filter((c) => !prev.some((d) => d.id === c.id))
    .map((c) => [c.id, c.name] as const);
  const removed = prev
    .filter((c) => !next.some((d) => d.id === c.id))
    .map((c) => [c.id, c.name] as const);
  return { added, removed };
}

/** Dedupe by id (later entry wins, as with Map) and sort by id. */
export function dedupeById(channels: Channel[]): Channel[] {
  return [...new Map(channels.map((c) => [c.id, c])).values()].sort((a, b) => a.id - b.id);
}

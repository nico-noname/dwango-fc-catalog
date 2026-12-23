// Single source of truth for the eight fanclub platforms: API sources,
// card colours, tag colours and filter buttons all derive from this
// list. `color` is the brand colour; `tagColor` is the .tag-platform
// background colour. They differ for Bayfm: its brand colour is navy
// (#000080) but its tag has always been gold (#ffd700), like Custom.
// Keep both fields.
//
// Editing this file (or data/custom-domains.json /
// src/data/default-hidden-ids.ts) and pushing to main triggers an
// automatic rebuild and deploy of the site.

export interface Platform {
  domain: string;
  label: string;
  slug: string;
  color: string;
  tagColor: string;
  apiBase: string;
}

export const PLATFORMS: Platform[] = [
  { domain: "nicochannel.jp", label: "NicoPlus", slug: "nicoplus", color: "#B22222", tagColor: "#b22222", apiBase: "https://api.nicochannel.jp" },
  { domain: "sheeta.jp", label: "Sheeta", slug: "sheeta", color: "#4682B4", tagColor: "#4682b4", apiBase: "https://api.sheeta.jp" },
  { domain: "qlover.jp", label: "Qlover", slug: "qlover", color: "#008000", tagColor: "#008000", apiBase: "https://api.qlover.jp" },
  { domain: "sapocia.com", label: "Sapocia", slug: "sapocia", color: "#F15BA6", tagColor: "#f15ba6", apiBase: "https://api.sapocia.com" },
  { domain: "audee-membership.jp", label: "Audee", slug: "audee", color: "#000080", tagColor: "#000080", apiBase: "https://api.audee-membership.jp" },
  { domain: "bayfm-channel.jp", label: "Bayfm", slug: "bayfm", color: "#000080", tagColor: "#ffd700", apiBase: "https://api.bayfm-channel.jp" },
  { domain: "tunku.jp", label: "Tunku", slug: "tunku", color: "#14A4AD", tagColor: "#14a4ad", apiBase: "https://api.tunku.jp" },
  { domain: "stardust-web.com", label: "Stardust", slug: "stardust", color: "#333333", tagColor: "#333333", apiBase: "https://api.stardust-web.com" },
];

export const CUSTOM_PLATFORM = {
  label: "Custom",
  slug: "custom",
  color: "#FFD700",
  tagColor: "#ffd700",
} as const;

export const API_SOURCES: string[] = PLATFORMS.map((p) => p.apiBase);

export function getPlatformForHost(hostname: string): Platform | undefined {
  return PLATFORMS.find((p) => p.domain === hostname);
}

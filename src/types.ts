// Shared shapes for the channel data flowing through fetcher -> builder.
// `raw` is the fanclub site payload returned by the platform APIs; only
// the fields the HTML generator actually reads are typed, the rest is
// carried through untouched.

export interface FanclubDesignDetail {
  design_color_type?: { id?: number };
  color_code?: string;
}

export interface FanclubSns {
  sns_page_url?: string;
  fanclub_sns?: { display_name?: string };
}

export interface FanclubDesign {
  logo_image_url?: string | null;
  app_icon_url?: string | null;
  design_color_theme?: { design_color_theme_details?: FanclubDesignDetail[] };
  fanclub_footer_snses?: FanclubSns[];
}

export interface FanclubSite {
  fanclub_code?: string;
  fanclub_site_name?: string;
  description?: string | null;
  hash_tag?: string | null;
  thumbnail_image_url?: string | null;
  favicon_url?: string | null;
  current_fanclub_design?: FanclubDesign;
  site_hashtags?: { hashtag_name?: string }[];
  [key: string]: unknown;
}

export interface Channel {
  id: number;
  name: string;
  url: string;
  /** Full site payload from the API (absent for failed fetches). */
  raw?: FanclubSite;
  /** False for channels whose detail fetch failed — no card is rendered. */
  generate: boolean;
}

/** One provider as listed by a platform API, or resolved from a custom domain. */
export interface ContentProvider {
  id: number;
  /** Site URL, e.g. "https://example.com" (already includes https://). */
  domain: string;
  api_endpoint?: string;
  fanclub_site: { id: number };
  [key: string]: unknown;
}

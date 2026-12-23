import { readFile } from "node:fs/promises";
import { CONFIG } from "../config.ts";
import type { Channel } from "../types.ts";
import { CUSTOM_PLATFORM, PLATFORMS, getPlatformForHost } from "../data/platforms.ts";

const escapeHtml = (str: string): string => {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return str.replace(/[&<>\"']/g, (m) => map[m]);
};

// API-supplied URLs go into href/src attributes: only http(s) may pass,
// so a javascript: (or data:) value can never become a live link.
function safeUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  try {
    const u = new URL(src.startsWith("//") ? `https:${src}` : src);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function resolvePlatform(hostname: string): { label: string; color: string; slug: string } {
  const platform = getPlatformForHost(hostname);
  if (!platform) return { label: CUSTOM_PLATFORM.label, color: CUSTOM_PLATFORM.color, slug: CUSTOM_PLATFORM.slug };
  return { label: platform.label, color: platform.color, slug: platform.slug };
}

// Design colour (design_color_type id 1) overrides the platform brand colour.
export function generateCardsHtml(targetChannels: Channel[]): string {
  return targetChannels
    .map((c) => {
      if (!c.generate) return "";
      const s = c.raw ?? {};
      const d = s.current_fanclub_design ?? {};
      const url = new URL(c.url);
      const platform = resolvePlatform(url.hostname);
      const details = d.design_color_theme?.design_color_theme_details;
      const designColor = Array.isArray(details)
        ? details.find((x) => x.design_color_type?.id === 1)?.color_code
        : undefined;
      // color_code lands in a style attribute; only a plain hex colour passes.
      const color =
        designColor && /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(designColor)
          ? designColor
          : platform.color;
      const cardUrl = escapeHtml(safeUrl(c.url) ?? "#");
      const plat = platform.slug;

      const tags = (s.site_hashtags?.[0]?.hashtag_name ?? "")
        .split(/[／・\s]+/)
        .map((t: string) => t.trim())
        .filter(Boolean);
      const siteTags = tags
        .map((t: string) => `<span class="tag tag-cat">${escapeHtml(t)}</span>`)
        .join("");

      const sns = (d.fanclub_footer_snses ?? [])
        .map(
          (x) =>
            `<a href="${escapeHtml(safeUrl(x.sns_page_url) ?? "#")}" target="_blank" rel="noreferrer" class="sns-link">${escapeHtml(x.fanclub_sns?.display_name ?? "")}</a>`,
        )
        .join("");

      const fmt = (src: string | null | undefined, params: Record<string, string | null>): string => {
        const safe = safeUrl(src);
        if (!safe) return "";
        const u = new URL(safe);
        Object.entries(params).forEach(([k, v]) => {
          if (v == null) u.searchParams.delete(k);
          else u.searchParams.set(k, v);
        });
        return u.toString();
      };

      const mainImg = fmt(s.thumbnail_image_url ?? d.logo_image_url, { time: null, height: "400" });
      const iconImg = fmt(d.app_icon_url ?? s.favicon_url, { time: null, height: "100" });

      const mainHtml = mainImg
        ? `<img src="${escapeHtml(mainImg)}" loading="lazy" decoding="async" width="640" height="360" alt="${escapeHtml(c.name)}" class="main-img">`
        : '<span class="no-img">No Image</span>';
      const iconHtml = iconImg
        ? `<img src="${escapeHtml(iconImg)}" loading="lazy" decoding="async" width="100" height="100" alt="" class="icon">`
        : '<span class="icon no-img"></span>';

      const kw = escapeHtml(
        [
          `#${c.id}`,
          `url:${url}`,
          c.name,
          s.description,
          s.hash_tag?.split(/[\n　]+/).join(" "),
          tags.map((v) => `#${v}`).join(" "),
        ]
          .filter(Boolean)
          .join("\n")
          .toLowerCase(),
      );

      const idAttr = s.fanclub_code ? ` id="${escapeHtml(s.fanclub_code)}"` : "";
      // Fav/hide buttons overlay the image's top-right corner on hover
      // (always visible on touch screens), so they never disturb the
      // header tags or block the image link.
      const cardActions = `<span class="card-actions"><button type="button" class="${CONFIG.DOM.CLASSES.FAV_BTN}" ${CONFIG.DOM.ATTRS.ID}="${escapeHtml(String(c.id))}" aria-pressed="false" aria-label="お気に入りに追加">★</button><button type="button" class="${CONFIG.DOM.CLASSES.HIDE_BTN}" ${CONFIG.DOM.ATTRS.ID}="${escapeHtml(String(c.id))}" aria-label="非表示にする">✕</button></span>`;
      return `
<li${idAttr} class="${CONFIG.DOM.CLASSES.CARD}" ${CONFIG.DOM.ATTRS.ID}="${escapeHtml(String(c.id))}" ${CONFIG.DOM.ATTRS.PLATFORM}="${plat}" ${CONFIG.DOM.ATTRS.SEARCH_TEXT}="${kw}" style="--brand-color: ${color}">
  <div class="card-link-wrapper">
    <a href="${cardUrl}" target="_blank" rel="noreferrer" class="card-img-link">
      <div class="card-img-container">${mainHtml}</div>
    </a>
    ${cardActions}
    <div class="card-body">
      <div class="card-header">
        <span class="tag tag-platform ${plat}">${platform.label}</span>
        <span class="tag tag-id">#${escapeHtml(String(c.id))}</span>
        ${siteTags}
      </div>
      <a href="${cardUrl}" target="_blank" rel="noreferrer" class="card-title-link">
        <div class="card-title">${iconHtml}<span>${escapeHtml(c.name)}</span></div>
      </a>
      <div class="card-sns">${sns}</div>
    </div>
  </div>
</li>`.trim();
    })
    .join("");
}

// Bayfm shares the Custom button.
function filterButtonsHtml(): string {
  const buttons: { slug: string; label: string }[] = [
    { slug: "all", label: "All" },
    ...PLATFORMS.filter((p) => p.slug !== "bayfm").map((p) => ({ slug: p.slug, label: p.label })),
    { slug: "custom bayfm", label: "Custom" },
  ];
  return buttons
    .map(
      (b, i) =>
        `<button class="${CONFIG.DOM.CLASSES.FILTER_BTN}${i === 0 ? ` ${CONFIG.DOM.CLASSES.ACTIVE}` : ""}" ${CONFIG.DOM.ATTRS.PLATFORM}="${b.slug}" aria-pressed="${i === 0}">${b.label}</button>`,
    )
    .join("\n    ");
}

export async function buildFullPage(cardsHtml: string): Promise<string> {
  // The default hidden ids ride along in the same JSON blob as the DOM
  // ids/classes, so the client can read them without another request.
  const domConfig = `<script id="${CONFIG.DOM.IDS.CONFIG_DATA}" type="application/json">${JSON.stringify({ ...CONFIG.DOM, DEFAULT_HIDDEN_IDS: CONFIG.DEFAULT_HIDDEN_IDS })}</script>`.trim();

  // Favorites is a separate toggle, not a platform filter: it composes
  // with the platform buttons instead of replacing them. Same for the
  // show-hidden toggle.
  const favAndHiddenButtons = `
    <button id="${CONFIG.DOM.IDS.FAV_FILTER}" class="${CONFIG.DOM.CLASSES.FILTER_BTN}" aria-pressed="false">★ Favorites</button>
    <button id="${CONFIG.DOM.IDS.SHOW_HIDDEN_TOGGLE}" class="${CONFIG.DOM.CLASSES.FILTER_BTN}" aria-pressed="false">Show hidden</button>`.trim();

  const body = `
<a class="skip-link" href="#${CONFIG.DOM.IDS.GRID_CONTAINER}">一覧へスキップ</a>
<h1 class="visually-hidden">Channel Catalog</h1>
${domConfig}
<div class="toolbar">
  <search>
    <label class="visually-hidden" for="${CONFIG.DOM.IDS.SEARCH_INPUT}">チャンネルを検索</label>
    <input type="search" id="${CONFIG.DOM.IDS.SEARCH_INPUT}" class="search-input" placeholder="検索..." enterkeyhint="search" autocomplete="off">
  </search>
  <p id="${CONFIG.DOM.IDS.RESULT_COUNT}" class="visually-hidden" aria-live="polite"></p>
  <div class="${CONFIG.DOM.CLASSES.FILTER_GROUP} filter-group--platforms" role="group" aria-label="プラットフォームで絞り込む">
    ${filterButtonsHtml()}
  </div>
  <div class="${CONFIG.DOM.CLASSES.FILTER_GROUP} filter-group--toggles" role="group" aria-label="Favorites and hidden">
    ${favAndHiddenButtons}
  </div>
  <button id="${CONFIG.DOM.IDS.THEME_TOGGLE}" class="btn-theme" title="テーマ切り替え" aria-label="テーマ切り替え" aria-pressed="false">🌓</button>
</div>
<main><ul class="grid" id="${CONFIG.DOM.IDS.GRID_CONTAINER}" tabindex="-1">${cardsHtml}</ul></main>`.trim();

  const template = await readFile(CONFIG.PATHS.ASSETS.TEMPLATE, "utf-8");
  // Function form: a channel name containing $` or $& must not expand
  // into template text.
  return template.replace(CONFIG.TOKENS.BODY, () => body);
}

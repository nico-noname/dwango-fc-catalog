import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFullPage, generateCardsHtml } from "../src/build/html-generator.ts";
import type { Channel } from "../src/types.ts";

function mockChannel(overrides: Partial<Channel> = {}): Channel {
  return {
    id: 123,
    name: "テストチャンネル",
    url: "https://sheeta.jp/ch/123",
    generate: true,
    raw: {
      fanclub_code: "test123",
      description: "説明文",
      hash_tag: "タグA\nタグB",
      thumbnail_image_url: "https://img.example.com/t.jpg?time=1",
      favicon_url: "https://img.example.com/f.ico",
      current_fanclub_design: {
        logo_image_url: "https://img.example.com/logo.png",
        app_icon_url: "https://img.example.com/icon.png",
        design_color_theme: {
          design_color_theme_details: [{ design_color_type: { id: 1 }, color_code: "#123456" }],
        },
        fanclub_footer_snses: [
          { sns_page_url: "https://x.com/foo", fanclub_sns: { display_name: "X" } },
        ],
      },
      site_hashtags: [{ hashtag_name: "タグ1／タグ2" }],
    },
    ...overrides,
  };
}

test("generateCardsHtml: card contains title, platform and design colour", () => {
  const html = generateCardsHtml([mockChannel()]);
  assert.ok(html.includes("テストチャンネル"));
  assert.ok(html.includes('data-platform="sheeta"'));
  assert.ok(html.includes("Sheeta"));
  assert.ok(html.includes("--brand-color: #123456"));
  assert.ok(html.includes("タグ1"));
  assert.ok(html.includes("sns-link"));
  assert.ok(html.includes("X"));
  assert.ok(html.includes('alt="テストチャンネル"'));
  assert.ok(html.includes('width="640" height="360"'));
  assert.ok(html.includes('loading="lazy"'));
  assert.ok(html.includes('decoding="async"'));
  assert.ok(html.startsWith("<li"));
});

test("generateCardsHtml: per-card favorite and hide buttons", () => {
  const html = generateCardsHtml([mockChannel()]);
  assert.ok(html.includes('class="fav-btn"'));
  assert.ok(html.includes('aria-label="お気に入りに追加"'));
  assert.ok(html.includes('class="hide-btn"'));
  assert.ok(html.includes('aria-label="非表示にする"'));
  assert.ok(html.includes('data-id="123"'));
  assert.ok(html.indexOf("card-actions") > html.indexOf("</a>"));
  assert.ok(html.indexOf("card-actions") < html.indexOf("card-body"));
  assert.ok(html.indexOf("card-actions") < html.indexOf("card-header"));
});

test("generateCardsHtml: empty list returns empty string", () => {
  assert.equal(generateCardsHtml([]), "");
});

test("generateCardsHtml: generate:false channels render nothing", () => {
  const html = generateCardsHtml([mockChannel({ generate: false, raw: undefined })]);
  assert.equal(html, "");
});

test("generateCardsHtml: NicoPlus is detected by exact hostname", () => {
  const html = generateCardsHtml([
    mockChannel({ id: 456, name: "ニコニコチャンネル", url: "https://nicochannel.jp/ch/456" }),
  ]);
  assert.ok(html.includes('data-platform="nicoplus"'));
  assert.ok(html.includes("NicoPlus"));
});

test("generateCardsHtml: unknown host falls back to Custom", () => {
  const html = generateCardsHtml([
    mockChannel({
      id: 789,
      name: "どこか",
      url: "https://example.com/ch/789",
      raw: { fanclub_code: "x789", current_fanclub_design: {} },
    }),
  ]);
  assert.ok(html.includes('data-platform="custom"'));
  assert.ok(html.includes("Custom"));
  assert.ok(html.includes("--brand-color: #FFD700"));
});

test("generateCardsHtml: no images renders No Image placeholders", () => {
  const html = generateCardsHtml([
    mockChannel({
      raw: { fanclub_code: "noimg", current_fanclub_design: {} },
    }),
  ]);
  assert.ok(html.includes("no-img"));
  assert.ok(html.includes("No Image"));
});

test("generateCardsHtml: channel names are HTML-escaped", () => {
  const html = generateCardsHtml([mockChannel({ name: "<script>alert(1)</script>" })]);
  assert.ok(!html.includes("<script>alert(1)"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
});

test("generateCardsHtml: API values cannot break out of attributes or inject schemes", () => {
  const html = generateCardsHtml([
    mockChannel({
      // Runtime data is untyped JSON; a hostile/broken payload must not
      // reach the page as markup.
      id: '1" onmouseover="alert(1)' as unknown as number,
      url: "javascript:alert(1)",
      raw: {
        fanclub_code: 'x" onclick="alert(1)',
        thumbnail_image_url: 'https://img.example.com/t.jpg" onerror="alert(1)',
        current_fanclub_design: {
          app_icon_url: "data:image/svg+xml,<svg onload=alert(1)>",
          design_color_theme: {
            design_color_theme_details: [
              { design_color_type: { id: 1 }, color_code: 'red" onmouseover="alert(1)' },
            ],
          },
          fanclub_footer_snses: [
            { sns_page_url: "javascript:alert(1)", fanclub_sns: { display_name: "X" } },
            {
              sns_page_url: 'https://x.com/foo" onclick="alert(1)',
              fanclub_sns: { display_name: "Y" },
            },
          ],
        },
      },
    }),
  ]);
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('onerror="'));
  assert.ok(!html.includes('onclick="'));
  assert.ok(!html.includes('onmouseover="'));
  assert.ok(!html.includes("data:image"));
  // Bad colour falls back to the platform (Custom) colour.
  assert.ok(html.includes("--brand-color: #FFD700"));
  // Card and SNS links degrade to "#" instead of a live javascript: href.
  assert.ok(html.includes('href="#"'));
});

test("buildFullPage: $` in a channel name does not duplicate the template head", async () => {
  const html = await buildFullPage(generateCardsHtml([mockChannel({ name: "a$`b$&c" })]));
  assert.equal(html.split("<!DOCTYPE html>").length - 1, 1);
  assert.equal(html.split("</head>").length - 1, 1);
  assert.ok(html.includes("a$`b$&amp;c"));
});

test("buildFullPage: toolbar, landmarks and filter buttons", async () => {
  const html = await buildFullPage(generateCardsHtml([mockChannel()]));
  assert.ok(html.includes("<!DOCTYPE html>"));
  assert.ok(html.includes('<a class="skip-link" href="#grid">'));
  assert.ok(html.includes('<h1 class="visually-hidden">Channel Catalog</h1>'));
  assert.ok(html.includes("<main>"));
  assert.ok(html.includes('<ul class="grid" id="grid"'));
  assert.ok(html.includes("<search>"));
  assert.ok(html.includes('type="search"'));
  assert.ok(html.includes('id="dom-config"'));
  assert.ok(html.includes('aria-live="polite"'));
  for (const label of ["All", "NicoPlus", "Sheeta", "Qlover", "Sapocia", "Audee", "Custom"]) {
    assert.ok(html.includes(`>${label}</button>`), `missing filter button ${label}`);
  }
  assert.ok(html.includes('data-platform="custom bayfm"'));
  assert.ok(html.includes('id="themeBtn"'));
  assert.ok(html.indexOf('id="themeBtn"') > html.indexOf('id="showHiddenBtn"'));
  assert.ok(html.includes('id="favFilterBtn"'));
  assert.ok(html.includes("★ Favorites"));
  assert.ok(html.includes('id="showHiddenBtn"'));
  assert.ok(html.includes("Show hidden"));
  // The two filter groups carry modifier classes so only the
  // platform group gets the stretching grid/balance treatment.
  assert.ok(html.includes('class="filter-group filter-group--platforms"'));
  assert.ok(html.includes('class="filter-group filter-group--toggles"'));
  assert.ok(html.includes('"DEFAULT_HIDDEN_IDS":[8,56,61,62,163'));
});

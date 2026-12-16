import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compileSass } from "../src/build/sass-compiler.ts";
import { buildHtml } from "../src/build/builder.ts";
import { CONFIG } from "../src/config.ts";
import type { Channel } from "../src/types.ts";

test("sass: compiles and includes platform tag colours from data", async () => {
  const css = await compileSass();
  assert.ok(css.includes(".tag-platform.nicoplus"));
  assert.ok(css.includes("#b22222"));
  assert.ok(css.includes(".tag-platform.sheeta"));
  assert.ok(css.includes("#4682b4"));
  // Bayfm's tag is gold (#ffd700), not its navy brand colour.
  assert.match(css, /\.tag-platform\.bayfm\s*\{\s*background:\s*#ffd700;?\s*\}/);
  assert.ok(css.includes("content-visibility: auto"));
  assert.ok(css.includes("color-scheme: light dark"));
  assert.ok(css.includes(".visually-hidden"));
  assert.ok(css.includes(".fav-btn"));
  assert.ok(css.includes(".hide-btn"));
  assert.ok(css.includes(".hidden-card"));
  assert.ok(css.includes("flex-wrap: wrap"));
  assert.ok(css.includes("@media (max-width: 640px)"));
});

const mockChannels: Channel[] = [
  {
    id: 1,
    name: "Sheeta Chan",
    url: "https://sheeta.jp/ch/1",
    generate: true,
    raw: { fanclub_code: "s1", current_fanclub_design: {} },
  },
  {
    id: 8,
    name: "Hidden Chan",
    url: "https://sheeta.jp/ch/8",
    generate: true,
    raw: { fanclub_code: "s8", current_fanclub_design: {} },
  },
  {
    id: 9,
    name: "Failed Chan",
    url: "https://sheeta.jp/ch/9",
    generate: false,
  },
];

test("builder: writes a single index with all channels, plus style/script/favicon (no trash, no sw.js)", async () => {
  await buildHtml(mockChannels);
  const index = await readFile(CONFIG.PATHS.DIST.INDEX, "utf-8");
  assert.ok(index.includes("Sheeta Chan"));
  // Id 8 is in DEFAULT_HIDDEN_IDS, but it is still built into the
  // same page (hidden client-side).
  assert.ok(index.includes("Hidden Chan"));
  assert.ok(!index.includes("Failed Chan"));
  assert.ok(index.includes("<main>"));

  await assert.rejects(readFile("./dist/trash.html", "utf-8"));
  await assert.rejects(readFile("./dist/sw.js", "utf-8"));

  const script = await readFile(CONFIG.PATHS.DIST.SCRIPT, "utf-8");
  const source = await readFile(CONFIG.PATHS.ASSETS.CLIENT_SCRIPT, "utf-8");
  assert.equal(script, source);

  const favicon = await readFile(CONFIG.PATHS.DIST.FAVICON, "utf-8");
  const faviconSource = await readFile(CONFIG.PATHS.ASSETS.FAVICON, "utf-8");
  assert.equal(favicon, faviconSource);
  assert.ok(index.includes('rel="icon"'));
  assert.ok(index.includes('href="favicon.svg"'));

  assert.ok(index.includes('"DEFAULT_HIDDEN_IDS":[8,56,61,62,163'));

  assert.ok(index.includes('class="fav-btn"'));
  assert.ok(index.includes('class="hide-btn"'));
  assert.ok(index.includes('id="favFilterBtn"'));
  assert.ok(index.includes('id="showHiddenBtn"'));
  assert.ok(index.includes("★ Favorites"));
  assert.ok(index.includes("Show hidden"));

  const css = await readFile(CONFIG.PATHS.DIST.STYLE, "utf-8");
  assert.ok(css.includes(".card"));
});

// Platform tag colours come from src/data/platforms.ts: the marker line
// in style.scss is replaced with a generated $platform-tag-colors map
// of slug -> (background, text), so the colours have a single source
// of truth and the text colour is derived, never hand-listed.
import { compileString } from "sass";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { CONFIG } from "../config.ts";
import { CUSTOM_PLATFORM, PLATFORMS } from "../data/platforms.ts";

const MARKER = "/* __PLATFORM_COLORS__ */";

// Tag text is 11px bold, so WCAG AA needs a 4.5:1 contrast ratio.
// White text is preferred (it reads better on saturated mid-tones at
// this size): if white falls short but darkening the background by
// at most 10% reaches AA, darken it the minimum amount and keep
// white (Sheeta: #4682b4 -> #427bab, 5.1%). Darkening further would
// change the brand colour's impression, so those tags switch to
// black text instead (Bayfm/Custom gold, Tunku).
const AA_RATIO = 4.5;
const MAX_DARKEN = 0.1;

// Exception: Sapocia keeps white text at 3.09:1. Reaching AA with
// white would mean darkening its brand pink by ~19% (#f15ba6 ->
// #c34a87), and black text on that pink reads heavy and sunken
// (user decision, 2026-12-28). This is the one tag below AA.
const WHITE_TEXT_EXCEPTIONS = new Set(["sapocia"]);

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`tagColor must be #rrggbb, got ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

export interface TagColors {
  background: string;
  color: string;
}

export function tagColorsFor(slug: string, tagColor: string): TagColors {
  const bg = parseHex(tagColor);
  if (WHITE_TEXT_EXCEPTIONS.has(slug) || contrast(bg, WHITE) >= AA_RATIO) {
    return { background: toHex(bg), color: "#ffffff" };
  }
  // Least darkening (0.1% steps toward black) that reaches AA with
  // white text, if it stays within MAX_DARKEN.
  for (let step = 1; step <= MAX_DARKEN * 1000; step++) {
    const scale = 1 - step / 1000;
    const darkened = bg.map((v) => Math.round(v * scale)) as Rgb;
    if (contrast(darkened, WHITE) >= AA_RATIO) {
      return { background: toHex(darkened), color: "#ffffff" };
    }
  }
  return { background: toHex(bg), color: "#000000" };
}

export function platformScssVariables(): string {
  const entries = [...PLATFORMS, CUSTOM_PLATFORM].map((p) => {
    const { background, color } = tagColorsFor(p.slug, p.tagColor);
    return `  "${p.slug}": (${background}, ${color})`;
  });
  return `$platform-tag-colors: (\n${entries.join(",\n")}\n);`;
}

export async function compileSass(): Promise<string> {
  const scss = await readFile(CONFIG.PATHS.ASSETS.STYLE_SCSS, "utf-8");
  if (!scss.includes(MARKER)) {
    throw new Error(`style.scss is missing the ${MARKER} marker line`);
  }
  const withColors = scss.replace(MARKER, platformScssVariables());
  const css = compileString(withColors, { style: "expanded" }).css;
  await mkdir(CONFIG.PATHS.DIST.DIR, { recursive: true });
  await writeFile(CONFIG.PATHS.DIST.STYLE, css);
  return css;
}

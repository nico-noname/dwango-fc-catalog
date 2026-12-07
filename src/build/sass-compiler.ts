// Platform tag colours come from src/data/platforms.ts: the marker line
// in style.scss is replaced with a generated $platform-tag-colors map,
// so the colours have a single source of truth.
import { compileString } from "sass";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { CONFIG } from "../config.ts";
import { CUSTOM_PLATFORM, PLATFORMS } from "../data/platforms.ts";

const MARKER = "/* __PLATFORM_COLORS__ */";

export function platformScssVariables(): string {
  const entries = [
    ...PLATFORMS.map((p) => `  "${p.slug}": ${p.tagColor}`),
    `  "${CUSTOM_PLATFORM.slug}": ${CUSTOM_PLATFORM.tagColor}`,
  ];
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

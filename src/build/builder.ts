// Build dist/: index.html (all generate:true channels — the
// default-hidden ones are in the page too, hidden client-side),
// style.css, script.js, favicon.svg.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { CONFIG } from "../config.ts";
import type { Channel } from "../types.ts";
import { compileSass } from "./sass-compiler.ts";
import { buildFullPage, generateCardsHtml } from "./html-generator.ts";

export async function buildHtml(channels: Channel[]): Promise<void> {
  await mkdir(CONFIG.PATHS.DIST.DIR, { recursive: true });
  // Remove stale files left over from older builds, so a fresh dist/
  // never ships them.
  await rm("./dist/sw.js", { force: true });
  await rm("./dist/trash.html", { force: true });

  const chans = [...channels].sort((a, b) => a.id - b.id);

  const clientScript = await readFile(CONFIG.PATHS.ASSETS.CLIENT_SCRIPT, "utf-8");

  const cards = generateCardsHtml(chans);
  const html = await buildFullPage(cards);

  await Promise.all([
    writeFile(CONFIG.PATHS.DIST.INDEX, html),
    cp(CONFIG.PATHS.ASSETS.FAVICON, CONFIG.PATHS.DIST.FAVICON),
    compileSass(),
    writeFile(CONFIG.PATHS.DIST.SCRIPT, clientScript),
  ]);
}

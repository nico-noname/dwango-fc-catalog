import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { fetchChannels } from "./fetcher/index.ts";
import { buildHtml } from "./build/builder.ts";

export async function main(): Promise<void> {
  try {
    console.log("Fetching channels...");
    const channels = await fetchChannels();

    console.log("Building HTML...");
    await buildHtml(channels);

    console.log("Build completed.");
  } catch (error) {
    console.error("Critical error:", error);
    process.exit(1);
  }
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  await main();
}

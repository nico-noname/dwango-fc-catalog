import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { CONFIG } from "../src/config.ts";

const isValidHtmlName = (name: string): boolean => /^[a-zA-Z][a-zA-Z0-9-_]*$/.test(name);

test("config: asset files referenced by PATHS exist", async () => {
  for (const [name, path] of Object.entries(CONFIG.PATHS.ASSETS)) {
    const info = await stat(path);
    assert.ok(info.isFile(), `${name} is not a file: ${path}`);
  }
});

test("config: DOM ids/classes are valid HTML names with no duplicates", () => {
  for (const [category, obj] of Object.entries(CONFIG.DOM)) {
    const values = Object.values(obj);
    for (const value of values) {
      assert.ok(isValidHtmlName(value), `[${category}] invalid name: ${value}`);
    }
    assert.equal(
      new Set(values).size,
      values.length,
      `[${category}] has duplicates: ${values}`,
    );
  }
});

test("config: client script uses the same dom-config id as CONFIG", async () => {
  assert.equal(CONFIG.DOM.IDS.CONFIG_DATA, "dom-config");
  const client = await readFile(CONFIG.PATHS.ASSETS.CLIENT_SCRIPT, "utf-8");
  assert.ok(client.includes('getElementById("dom-config")'));
  assert.ok(client.includes("aimaiRegex"));
  assert.ok(client.includes("applyFilters"));
});

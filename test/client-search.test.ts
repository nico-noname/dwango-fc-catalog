// Behavioural tests for src/client/search.js, run in a vm with a
// minimal DOM stub and tested for real rather than by string match.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { CONFIG } from "../src/config.ts";

interface CardStub {
  dataset: { platform: string; id: string };
  getAttribute: (name: string) => string | null;
  classList: {
    toggle: (cls: string, force?: boolean) => void;
    contains: (cls: string) => boolean;
    add: (cls: string) => void;
    remove: (cls: string) => void;
  };
  _hidden: () => boolean;
  _hiddenCard: () => boolean;
}

function makeCard(searchText: string, platform: string, id: number): CardStub {
  const classes = new Set<string>();
  return {
    dataset: { platform, id: String(id) },
    getAttribute: (name: string) => (name === "data-search" ? searchText : null),
    classList: {
      toggle: (cls: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(cls)) classes.delete(cls);
          else classes.add(cls);
        } else if (force) classes.add(cls);
        else classes.delete(cls);
      },
      contains: (cls: string) => classes.has(cls),
      add: (cls: string) => classes.add(cls),
      remove: (cls: string) => classes.delete(cls),
    },
    _hidden: () => classes.has("hidden"),
    _hiddenCard: () => classes.has("hidden-card"),
  };
}

interface ButtonStub {
  dataset: { platform: string };
  classList: { add: (c: string) => void; remove: (c: string) => void; contains: (c: string) => boolean };
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  closest: (sel: string) => ButtonStub | null;
  _pressed: () => string | null;
}

function makeFilterButton(platform: string, active: boolean): ButtonStub {
  const classes = new Set<string>(active ? ["active"] : []);
  const attrs = new Map<string, string>([["aria-pressed", String(active)]]);
  const button: ButtonStub = {
    dataset: { platform },
    classList: {
      add: (c: string) => classes.add(c),
      remove: (c: string) => classes.delete(c),
      contains: (c: string) => classes.has(c),
    },
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    closest: (sel: string) => (sel.includes("filter-btn") ? button : null),
    _pressed: () => attrs.get("aria-pressed") ?? null,
  };
  return button;
}

interface CardButtonStub {
  dataset: { id: string };
  textContent: string;
  listeners: Record<string, ((...args: unknown[]) => void)[]>;
  addEventListener: (type: string, fn: (...args: unknown[]) => void) => void;
  classList: {
    toggle: (cls: string, force?: boolean) => void;
    contains: (cls: string) => boolean;
    add: (cls: string) => void;
    remove: (cls: string) => void;
  };
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  _pressed: () => string | null;
  _label: () => string | null;
}

function makeCardButton(id: number, label: string, text: string): CardButtonStub {
  const classes = new Set<string>();
  const attrs = new Map<string, string>([
    ["aria-label", label],
    ["aria-pressed", "false"],
  ]);
  const button: CardButtonStub = {
    dataset: { id: String(id) },
    textContent: text,
    listeners: {} as Record<string, ((...args: unknown[]) => void)[]>,
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      (this.listeners[type] ??= []).push(fn);
    },
    classList: {
      toggle: (cls: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(cls)) classes.delete(cls);
          else classes.add(cls);
        } else if (force) classes.add(cls);
        else classes.delete(cls);
      },
      contains: (cls: string) => classes.has(cls),
      add: (cls: string) => classes.add(cls),
      remove: (cls: string) => classes.delete(cls),
    },
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    _pressed: () => attrs.get("aria-pressed") ?? null,
    _label: () => attrs.get("aria-label") ?? null,
  };
  return button;
}

interface ToolbarButtonStub {
  textContent: string;
  listeners: Record<string, ((...args: unknown[]) => void)[]>;
  addEventListener: (type: string, fn: (...args: unknown[]) => void) => void;
  classList: {
    toggle: (cls: string, force?: boolean) => void;
    contains: (cls: string) => boolean;
    add: (cls: string) => void;
    remove: (cls: string) => void;
  };
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  _pressed: () => string | null;
}

function makeToolbarButton(text: string): ToolbarButtonStub {
  const classes = new Set<string>();
  const attrs = new Map<string, string>([["aria-pressed", "false"]]);
  const button: ToolbarButtonStub = {
    textContent: text,
    listeners: {} as Record<string, ((...args: unknown[]) => void)[]>,
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      (this.listeners[type] ??= []).push(fn);
    },
    classList: {
      toggle: (cls: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(cls)) classes.delete(cls);
          else classes.add(cls);
        } else if (force) classes.add(cls);
        else classes.delete(cls);
      },
      contains: (cls: string) => classes.has(cls),
      add: (cls: string) => classes.add(cls),
      remove: (cls: string) => classes.delete(cls),
    },
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    getAttribute: (name: string) => attrs.get(name) ?? null,
    _pressed: () => attrs.get("aria-pressed") ?? null,
  };
  return button;
}

interface Harness {
  input: { value: string; listeners: Record<string, ((...args: unknown[]) => void)[]> };
  themeBtn: {
    textContent: string;
    listeners: Record<string, ((...args: unknown[]) => void)[]>;
    attrs: Map<string, string>;
    setAttribute: (n: string, v: string) => void;
    getAttribute: (n: string) => string | null;
  };
  resultCount: { textContent: string };
  meta: { content: string };
  root: { dataset: Record<string, string> };
  cards: CardStub[];
  favButtons: CardButtonStub[];
  hideButtons: CardButtonStub[];
  favFilterBtn: ToolbarButtonStub;
  showHiddenBtn: ToolbarButtonStub;
  filterButtons: ButtonStub[];
  filterGroupListeners: Record<string, ((e: { target: unknown }) => void)[]>;
  storage: Map<string, string>;
  setQuery: (q: string) => Promise<void>;
  clickFilter: (platform: string) => void;
  clickTheme: () => void;
  clickFav: (id: number) => void;
  clickHide: (id: number) => void;
  clickFavFilter: () => void;
  clickShowHidden: () => void;
  cardById: (id: number) => CardStub;
}

interface LoadOptions {
  defaultHiddenIds?: number[];
  storage?: Map<string, string>;
}

async function loadHarness(
  cardDefs: { text: string; platform: string; id?: number }[],
  opts: LoadOptions = {},
): Promise<Harness> {
  const code = await readFile(CONFIG.PATHS.ASSETS.CLIENT_SCRIPT, "utf-8");
  const storage = opts.storage ?? new Map<string, string>();
  const localStorage = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  };
  const input = {
    value: "",
    listeners: {} as Record<string, ((...args: unknown[]) => void)[]>,
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      (this.listeners[type] ??= []).push(fn);
    },
  };
  const themeBtn = {
    textContent: "🌓",
    listeners: {} as Record<string, ((...args: unknown[]) => void)[]>,
    attrs: new Map<string, string>(),
    addEventListener(type: string, fn: (...args: unknown[]) => void) {
      (this.listeners[type] ??= []).push(fn);
    },
    setAttribute(n: string, v: string) {
      this.attrs.set(n, v);
    },
    getAttribute(n: string) {
      return this.attrs.get(n) ?? null;
    },
  };
  const resultCount = { textContent: "" };
  const meta = { content: "light dark" };
  const root = {
    dataset: {} as Record<string, string>,
    classList: { add() {}, remove() {} },
    offsetWidth: 0,
  };
  const cards = cardDefs.map((d, i) => makeCard(d.text, d.platform, d.id ?? i + 1));
  const favButtons = cards.map((c) => makeCardButton(Number(c.dataset.id), "お気に入りに追加", "★"));
  const hideButtons = cards.map((c) => makeCardButton(Number(c.dataset.id), "非表示にする", "✕"));
  const favFilterBtn = makeToolbarButton("★ Favorites");
  const showHiddenBtn = makeToolbarButton("Show hidden");
  const filterButtons = [
    makeFilterButton("all", true),
    makeFilterButton("sheeta", false),
    makeFilterButton("nicoplus", false),
  ];
  const filterGroupListeners: Record<string, ((e: { target: unknown }) => void)[]> = {};
  const filterGroup = {
    querySelector: (sel: string) => {
      if (sel === ".active") return filterButtons.find((b) => b.classList.contains("active")) ?? null;
      return null;
    },
    querySelectorAll: (sel: string) => (sel === ".filter-btn" ? filterButtons : []),
    addEventListener(type: string, fn: (e: { target: unknown }) => void) {
      (filterGroupListeners[type] ??= []).push(fn);
    },
  };
  const domConfig = { ...CONFIG.DOM, DEFAULT_HIDDEN_IDS: opts.defaultHiddenIds ?? [] };
  const elements: Record<string, unknown> = {
    "dom-config": { textContent: JSON.stringify(domConfig) },
    searchInput: input,
    themeBtn,
    resultCount,
    [CONFIG.DOM.IDS.FAV_FILTER]: favFilterBtn,
    [CONFIG.DOM.IDS.SHOW_HIDDEN_TOGGLE]: showHiddenBtn,
  };
  const documentStub = {
    getElementById: (id: string) => elements[id] ?? null,
    querySelector: (sel: string) => {
      if (sel === 'meta[name="color-scheme"]') return meta;
      if (sel === ".filter-group") return filterGroup;
      return null;
    },
    querySelectorAll: (sel: string) => {
      if (sel === ".card") return cards;
      if (sel === ".fav-btn") return favButtons;
      if (sel === ".hide-btn") return hideButtons;
      return [];
    },
    documentElement: root,
  };
  const sandbox = {
    document: documentStub,
    localStorage,
    window: { addEventListener() {} },
    console,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const fireClick = (btn: { listeners: Record<string, ((...args: unknown[]) => void)[]> }) => {
    for (const fn of btn.listeners["click"] ?? []) fn();
  };
  return {
    input,
    themeBtn,
    resultCount,
    meta,
    root,
    cards,
    favButtons,
    hideButtons,
    favFilterBtn,
    showHiddenBtn,
    filterButtons,
    filterGroupListeners,
    storage,
    async setQuery(q: string) {
      input.value = q;
      for (const fn of input.listeners["input"] ?? []) fn();
      await new Promise((r) => setTimeout(r, 200));
    },
    clickFilter(platform: string) {
      const btn = filterButtons.find((b) => b.dataset.platform === platform);
      assert.ok(btn, `no filter button for ${platform}`);
      for (const fn of filterGroupListeners["click"] ?? []) fn({ target: btn });
    },
    clickTheme() {
      for (const fn of themeBtn.listeners["click"] ?? []) fn();
    },
    clickFav(id: number) {
      const btn = favButtons.find((b) => b.dataset.id === String(id));
      assert.ok(btn, `no fav button for ${id}`);
      fireClick(btn);
    },
    clickHide(id: number) {
      const btn = hideButtons.find((b) => b.dataset.id === String(id));
      assert.ok(btn, `no hide button for ${id}`);
      fireClick(btn);
    },
    clickFavFilter() {
      fireClick(favFilterBtn);
    },
    clickShowHidden() {
      fireClick(showHiddenBtn);
    },
    cardById(id: number) {
      const card = cards.find((c) => c.dataset.id === String(id));
      assert.ok(card, `no card for ${id}`);
      return card;
    },
  };
}

const CARDS = [
  { text: "かんたんチャンネル\n#1\nurl:https://sheeta.jp/ch/1", platform: "sheeta", id: 1 },
  { text: "すずきチャンネル\n#2\nurl:https://nicochannel.jp/ch/2", platform: "nicoplus", id: 2 },
  { text: "test channel\n#3\nurl:https://example.com/ch/3", platform: "custom", id: 3 },
];

test("client search: aimai kana matches hiragana against katakana text", async () => {
  const h = await loadHarness([
    { text: "カンタンちゃんねる", platform: "sheeta" },
    { text: "すずきちゃんねる", platform: "nicoplus" },
  ]);
  await h.setQuery("かんたん");
  assert.equal(h.cards[0]._hidden(), false);
  assert.equal(h.cards[1]._hidden(), true);
  assert.equal(h.resultCount.textContent, "1件表示中");
});

test("client search: AND / OR / NOT / parentheses", async () => {
  const h = await loadHarness(CARDS);
  await h.setQuery("かんたん すずき");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, true, true]);
  await h.setQuery("かんたん|すずき");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, true]);
  await h.setQuery("-すずき");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, false]);
  await h.setQuery("(かんたん|すずき)");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, true]);
  await h.setQuery("");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, false]);
  assert.equal(h.resultCount.textContent, "3件表示中");
});

test("client search: platform filter button + aria-pressed", async () => {
  const h = await loadHarness(CARDS);
  h.clickFilter("sheeta");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, true]);
  assert.equal(h.filterButtons[1]._pressed(), "true");
  assert.equal(h.filterButtons[0]._pressed(), "false");
  h.clickFilter("all");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, false]);
});

test("client search: theme toggle persists and mirrors to meta", async () => {
  const h = await loadHarness(CARDS);
  assert.equal(h.root.dataset["theme"], "light");
  assert.equal(h.themeBtn.textContent, "☀️");
  h.clickTheme();
  assert.equal(h.storage.get("theme"), "dark");
  assert.equal(h.meta.content, "dark");
  assert.equal(h.root.dataset["theme"], "dark");
  assert.equal(h.themeBtn.textContent, "🌙");
  assert.equal(h.themeBtn.getAttribute("aria-pressed"), "true");
  h.clickTheme();
  assert.equal(h.storage.get("theme"), "light");
  assert.equal(h.meta.content, "light");
});

test("client search: input is debounced 150 ms", async () => {
  const h = await loadHarness(CARDS);
  h.input.value = "かんたん";
  for (const fn of h.input.listeners["input"] ?? []) fn();
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, false]);
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, true]);
  assert.equal(h.resultCount.textContent, "1件表示中");
});

test("client favorites/hide: default hidden ids are hidden on load, defaults are NOT copied to localStorage", async () => {
  const h = await loadHarness(CARDS, { defaultHiddenIds: [2] });
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, false]);
  assert.equal(h.resultCount.textContent, "2件表示中");
  assert.equal(h.storage.get("hiddenAdd"), undefined);
  assert.equal(h.storage.get("hiddenRemove"), undefined);
  assert.equal(h.storage.get("favorites"), undefined);
  assert.equal(h.hideButtons[1]._label(), "非表示を解除");
  assert.equal(h.hideButtons[1].textContent, "👁");
});

test("client favorites/hide: hide button hides a channel and persists in hiddenAdd", async () => {
  const h = await loadHarness(CARDS);
  h.clickHide(1);
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, false, false]);
  assert.equal(h.resultCount.textContent, "2件表示中");
  assert.equal(h.storage.get("hiddenAdd"), "[1]");
  assert.equal(h.storage.get("hiddenRemove"), "[]");
  assert.equal(h.hideButtons[0]._label(), "非表示を解除");
  const h2 = await loadHarness(CARDS, { storage: h.storage });
  assert.deepEqual(h2.cards.map((c) => c._hidden()), [true, false, false]);
});

test("client favorites/hide: show-hidden mode shows ONLY hidden cards, unhide works", async () => {
  const h = await loadHarness(CARDS, { defaultHiddenIds: [2] });
  h.clickShowHidden();
  assert.equal(h.showHiddenBtn._pressed(), "true");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, false, true]);
  assert.equal(h.cardById(2)._hiddenCard(), true);
  assert.equal(h.cardById(1)._hiddenCard(), false);
  assert.equal(h.resultCount.textContent, "1件表示中");
  h.clickHide(2);
  assert.equal(h.storage.get("hiddenRemove"), "[2]");
  assert.equal(h.storage.get("hiddenAdd"), "[]");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, true, true]);
  assert.equal(h.resultCount.textContent, "0件表示中");
  assert.equal(h.cardById(2)._hiddenCard(), false);
  assert.equal(h.hideButtons[1]._label(), "非表示にする");
  h.clickShowHidden();
  assert.equal(h.showHiddenBtn._pressed(), "false");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, false]);
});

test("client favorites/hide: favorite toggle persists, favorites filter shows only favorites", async () => {
  const h = await loadHarness(CARDS);
  h.clickFav(1);
  assert.equal(h.storage.get("favorites"), "[1]");
  assert.equal(h.favButtons[0]._pressed(), "true");
  assert.equal(h.favButtons[0]._label(), "お気に入りから解除");
  h.clickFavFilter();
  assert.equal(h.favFilterBtn._pressed(), "true");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, true]);
  assert.equal(h.resultCount.textContent, "1件表示中");
  h.clickFavFilter();
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, false]);
  h.clickFav(1);
  assert.equal(h.storage.get("favorites"), "[]");
  assert.equal(h.favButtons[0]._pressed(), "false");
  const h2 = await loadHarness(CARDS, { storage: h.storage });
  h2.clickFav(2);
  const h3 = await loadHarness(CARDS, { storage: h2.storage });
  assert.equal(h3.favButtons[1]._pressed(), "true");
  h3.clickFavFilter();
  assert.deepEqual(h3.cards.map((c) => c._hidden()), [true, false, true]);
});

test("client favorites/hide: favorites filter composes with the platform filter", async () => {
  const h = await loadHarness(CARDS);
  h.clickFav(1);
  h.clickFav(2);
  h.clickFilter("sheeta");
  h.clickFavFilter();
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, true, true]);
  h.clickFilter("all");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [false, false, true]);
  assert.equal(h.resultCount.textContent, "2件表示中");
});

test("client favorites/hide: hidden cards stay hidden even when the search matches them", async () => {
  const h = await loadHarness(CARDS, { defaultHiddenIds: [2] });
  await h.setQuery("すずき");
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, true, true]);
  assert.equal(h.resultCount.textContent, "0件表示中");
  h.clickShowHidden();
  assert.deepEqual(h.cards.map((c) => c._hidden()), [true, false, true]);
  assert.equal(h.resultCount.textContent, "1件表示中");
});

import { DEFAULT_HIDDEN_IDS } from "./data/default-hidden-ids.ts";
import { API_SOURCES } from "./data/platforms.ts";
import { CUSTOM_DOMAINS } from "./data/custom-domains.ts";

export const CONFIG = {
  DEFAULT_HIDDEN_IDS,
  API_SOURCES,
  CUSTOM_DOMAINS,
  DATA_FILE: "./channels.json",

  PATHS: {
    ASSETS: {
      TEMPLATE: "./assets/template.html",
      STYLE_SCSS: "./assets/style.scss",
      CLIENT_SCRIPT: "./src/client/search.js",
      FAVICON: "./assets/favicon.svg",
    },
    DIST: {
      DIR: "./dist",
      INDEX: "./dist/index.html",
      STYLE: "./dist/style.css",
      SCRIPT: "./dist/script.js",
      FAVICON: "./dist/favicon.svg",
    },
  },

  TOKENS: {
    BODY: "<!--{{__BODY__}}-->",
  },

  // Mirrored into the page as JSON (script#dom-config); keep in sync
  // with the client script. DEFAULT_HIDDEN_IDS is added to that JSON
  // by html-generator.ts, not here.
  DOM: {
    IDS: {
      SEARCH_INPUT: "searchInput",
      THEME_TOGGLE: "themeBtn",
      GRID_CONTAINER: "grid",
      CONFIG_DATA: "dom-config",
      RESULT_COUNT: "resultCount",
      FAV_FILTER: "favFilterBtn",
      SHOW_HIDDEN_TOGGLE: "showHiddenBtn",
    },
    CLASSES: {
      FILTER_BTN: "filter-btn",
      FILTER_GROUP: "filter-group",
      CARD: "card",
      ACTIVE: "active",
      HIDDEN: "hidden",
      FAV_BTN: "fav-btn",
      HIDE_BTN: "hide-btn",
      HIDDEN_CARD: "hidden-card",
    },
    ATTRS: {
      ID: "data-id",
      PLATFORM: "data-platform",
      SEARCH_TEXT: "data-search",
    },
  },
} as const;

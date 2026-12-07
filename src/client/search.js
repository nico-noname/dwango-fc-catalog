
(function () {
  const configEl = document.getElementById("dom-config");
  if (!configEl) return;

  const root = document.documentElement;
  const cfg = JSON.parse(configEl.textContent);

  const input = document.getElementById(cfg.IDS.SEARCH_INPUT);
  const themeBtn = document.getElementById(cfg.IDS.THEME_TOGGLE);
  const resultCount = document.getElementById(cfg.IDS.RESULT_COUNT);
  const cards = document.querySelectorAll("." + cfg.CLASSES.CARD);

  // Effective hidden = (DEFAULT_HIDDEN_IDS ∪ hiddenAdd) − hiddenRemove.
  // The defaults are never copied into localStorage, so changing the
  // repo list changes what a returning visitor sees by default.
  const storeGet = (key) => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  };
  const storeSet = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      /* storage unavailable (e.g. private mode): just don't persist */
    }
  };
  const loadIdSet = (key) => {
    const set = new Set();
    try {
      const arr = JSON.parse(storeGet(key) || "[]");
      if (Array.isArray(arr)) {
        arr.forEach((v) => {
          if (Number.isInteger(v)) set.add(v);
        });
      }
    } catch (e) {}
    return set;
  };
  const saveIdSet = (key, set) => {
    storeSet(key, JSON.stringify([...set].sort((a, b) => a - b)));
  };

  const defaultHiddenIds = Array.isArray(cfg.DEFAULT_HIDDEN_IDS) ? cfg.DEFAULT_HIDDEN_IDS : [];
  const defaultHidden = new Set(defaultHiddenIds.filter((v) => Number.isInteger(v)));
  const favorites = loadIdSet("favorites");
  const hiddenAdd = loadIdSet("hiddenAdd");
  const hiddenRemove = loadIdSet("hiddenRemove");

  const isHidden = (id) => (defaultHidden.has(id) || hiddenAdd.has(id)) && !hiddenRemove.has(id);

  // View toggles (in-memory only; the underlying choices persist).
  let favoritesOnly = false;
  let showHidden = false;

  const cardId = (el) => {
    const n = Number(el.dataset ? el.dataset.id : NaN);
    return Number.isInteger(n) ? n : null;
  };

  const favButtons = document.querySelectorAll("." + cfg.CLASSES.FAV_BTN);
  const hideButtons = document.querySelectorAll("." + cfg.CLASSES.HIDE_BTN);

  const syncCardControls = () => {
    favButtons.forEach((btn) => {
      const id = Number(btn.dataset ? btn.dataset.id : NaN);
      const fav = Number.isInteger(id) && favorites.has(id);
      btn.setAttribute("aria-pressed", String(fav));
      btn.classList.toggle(cfg.CLASSES.ACTIVE, fav);
      btn.setAttribute("aria-label", fav ? "お気に入りから解除" : "お気に入りに追加");
    });
    hideButtons.forEach((btn) => {
      const id = Number(btn.dataset ? btn.dataset.id : NaN);
      const hidden = Number.isInteger(id) && isHidden(id);
      btn.setAttribute("aria-label", hidden ? "非表示を解除" : "非表示にする");
      btn.textContent = hidden ? "👁" : "✕";
    });
  };

  const aimaiRegex = (() => {
    const a = "[あぁアァｧｱ]", i = "[いぃイィｨｲ]", u = "[うぅウゥｩｳ]", e = "[えぇエェｪｴ]", o = "[おぉオォｫｵ]", ka = "[がガかカｶ]", ki = "[ぎギきキｷ]", ku = "[ぐグくクｸ]", ke = "[げゲけケｹ]", ko = "[ごゴこコｺ]", sa = "[ざザさサｻ]", si = "[じジしシｼ]", su = "[ずズすスｽ]", se = "[ぜゼせセｾ]", so = "[ぞゾそソｿ]", ta = "[だダたタﾀ]", ti = "[ぢヂちチﾁ]", tu = "[づつヅツっッﾂｯ]", te = "[でてデテﾃ]", to = "[どとドトﾄ]", na = "[なナﾅ]", ni = "[にニﾆ]", nu = "[ぬヌﾇ]", ne = "[ネねﾈ]", no = "[のノﾉ]", ha = "[ぱパばバはハﾊ]", hi = "[ぴピびビひヒﾋ]", fu = "[ぷプぶブふフﾌ]", he = "[ぺペべベへヘﾍ]", ho = "[ぽポぼボほホﾎ]", ma = "[まマﾏ]", mi = "[みミﾐ]", mu = "[むムﾑ]", me = "[めメﾒ]", mo = "[もモﾓ]", ya = "[ゃャやヤﾔ]", yu = "[ゅュゆユﾕ]", yo = "[ょョよヨﾖ]", ra = "[らラﾗ]", ri = "[りリﾘ]", ru = "[るルﾙ]", re = "[れレﾚ]", ro = "[ろロﾛ]", wa = "[ゎヮわワﾜ]", wi = "[ゐヰｨ]", we = "[ゑヱｴ]", wo = "[をヲｦ]", nn = "[んンﾝ]", vu = "[ゔヴｳ]";

    const AIMAI_MAP = {
    36: "\\$", 65284: "\\$", 40: "\\(", 65288: "\\(", 41: "\\)", 65289: "\\)", 42: "\\*", 65290: "\\*", 43: "\\+", 65291: "\\+", 46: "\\.", 65294: "\\.", 63: "\\?", 65311: "\\?", 91: "\\[", 65339: "\\[", 92: "\\\\", 65340: "\\\\", 93: "\\]", 65341: "\\]", 94: "\\^", 65342: "\\^", 123: "\\{", 65371: "\\{", 124: "\\|", 65372: "\\|", 125: "\\}", 65373: "\\}", 48: "[0０]", 65296: "[0０]", 49: "[1１]", 65297: "[1１]", 50: "[2２]", 65298: "[2２]", 51: "[3３]", 65299: "[3３]", 52: "[4４]", 65300: "[4４]", 53: "[5５]", 65301: "[5５]", 54: "[6６]", 65302: "[6６]", 55: "[7７]", 65303: "[7７]", 56: "[8８]", 65304: "[8８]", 57: "[9９]", 65305: "[9９]", 65: "[AＡ]", 97: "[aａ]", 65313: "[AＡ]", 65345: "[aａ]", 66: "[BＢ]", 98: "[bｂ]", 65314: "[BＢ]", 65346: "[bｂ]", 67: "[CＣ]", 99: "[cｃ]", 65315: "[CＣ]", 65347: "[cｃ]", 68: "[DＤ]", 100: "[dｄ]", 65316: "[DＤ]", 65348: "[dｄ]", 69: "[EＥ]", 101: "[eｅ]", 65317: "[EＥ]", 65349: "[eｅ]", 70: "[FＦ]", 102: "[fｆ]", 65318: "[FＦ]", 65350: "[fｆ]", 71: "[GＧ]", 103: "[gｇ]", 65319: "[GＧ]", 65351: "[gｇ]", 72: "[HＨ]", 104: "[hｈ]", 65320: "[HＨ]", 65352: "[hｈ]", 73: "[IＩ]", 105: "[iｉ]", 65321: "[IＩ]", 65353: "[iｉ]", 74: "[JＪ]", 106: "[jｊ]", 65322: "[JＪ]", 65354: "[jｊ]", 75: "[KＫ]", 107: "[kｋ]", 65323: "[KＫ]", 65355: "[kｋ]", 76: "[LＬ]", 108: "[lｌ]", 65324: "[LＬ]", 65356: "[lｌ]", 77: "[MＭ]", 109: "[mｍ]", 65325: "[MＭ]", 65357: "[mｍ]", 78: "[NＮ]", 110: "[nｎ]", 65326: "[NＮ]", 65358: "[nｎ]", 79: "[OＯ]", 111: "[oｏ]", 65327: "[OＯ]", 65359: "[oｏ]", 80: "[PＰ]", 112: "[pｐ]", 65328: "[PＰ]", 65360: "[pｐ]", 81: "[QＱ]", 113: "[qｑ]", 65329: "[QＱ]", 65361: "[qｑ]", 82: "[RＲ]", 114: "[rｒ]", 65330: "[RＲ]", 65362: "[rｒ]", 83: "[SＳ]", 115: "[sｓ]", 65331: "[SＳ]", 65363: "[sｓ]", 84: "[TＴ]", 116: "[tｔ]", 65332: "[TＴ]", 65364: "[tｔ]", 85: "[UＵ]", 117: "[uｕ]", 65333: "[UＵ]", 65365: "[uｕ]", 86: "[VＶ]", 118: "[vｖ]", 65334: "[VＶ]", 65366: "[vｖ]", 87: "[WＷ]", 119: "[wｗ]", 65335: "[WＷ]", 65367: "[wｗ]", 88: "[XＸ]", 120: "[xｘ]", 65336: "[XＸ]", 65368: "[xｘ]", 89: "[YＹ]", 121: "[yｙ]", 65337: "[YＹ]", 65369: "[yｙ]", 90: "[ZＺ]", 122: "[zｚ]", 65338: "[ZＺ]", 65370: "[zｚ]", 12353: a, 12354: a, 12449: a, 12450: a, 65393: a, 65383: a, 12355: i, 12356: i, 12451: i, 12452: i, 65394: i, 65384: i, 12357: u, 12358: u, 12453: u, 12454: u, 65395: u, 65385: u, 12359: e, 12360: e, 12455: e, 12456: e, 65396: e, 65386: e, 12361: o, 12362: o, 12457: o, 12458: o, 65397: o, 65387: o, 12363: ka, 12364: ka, 12459: ka, 12460: ka, 65398: ka, 12365: ki, 12366: ki, 12461: ki, 12462: ki, 65399: ki, 12367: ku, 12368: ku, 12463: ku, 12464: ku, 65400: ku, 12369: ke, 12370: ke, 12465: ke, 12466: ke, 65401: ke, 12371: ko, 12372: ko, 12467: ko, 12468: ko, 65402: ko, 12373: sa, 12374: sa, 12469: sa, 12470: sa, 65403: sa, 12375: si, 12376: si, 12471: si, 12472: si, 65404: si, 12377: su, 12378: su, 12473: su, 12474: su, 65405: su, 12379: se, 12380: se, 12475: se, 12476: se, 65406: se, 12381: so, 12382: so, 12477: so, 12478: so, 65407: so, 12383: ta, 12384: ta, 12479: ta, 12480: ta, 65408: ta, 12385: ti, 12386: ti, 12481: ti, 12482: ti, 65409: ti, 12387: tu, 12388: tu, 12389: tu, 12483: tu, 12484: tu, 12485: tu, 65391: tu, 65410: tu, 12390: te, 12391: te, 12486: te, 12487: te, 65411: te, 12392: to, 12393: to, 12488: to, 12489: to, 65412: to, 12394: na, 12490: na, 65413: na, 12395: ni, 12491: ni, 65414: ni, 12396: nu, 12492: nu, 65415: nu, 12397: ne, 12493: ne, 65416: ne, 12398: no, 12494: no, 65417: no, 12399: ha, 12400: ha, 12401: ha, 12495: ha, 12496: ha, 12497: ha, 65418: ha, 12402: hi, 12403: hi, 12404: hi, 12498: hi, 12499: hi, 12500: hi, 65419: hi, 12405: fu, 12406: fu, 12407: fu, 12501: fu, 12502: fu, 12503: fu, 65420: fu, 12408: he, 12409: he, 12410: he, 12504: he, 12505: he, 12506: he, 65421: he, 12411: ho, 12412: ho, 12413: ho, 12507: ho, 12508: ho, 12509: ho, 65422: ho, 12414: ma, 12510: ma, 65423: ma, 12415: mi, 12511: mi, 65424: mi, 12416: mu, 12512: mu, 65425: mu, 12417: me, 12513: me, 65426: me, 12418: mo, 12514: mo, 65427: mo, 12419: ya, 12420: ya, 12515: ya, 12516: ya, 65428: ya, 65388: ya, 12421: yu, 12422: yu, 12517: yu, 12518: yu, 65429: yu, 65389: yu, 12423: yo, 12424: yo, 12519: yo, 12520: yo, 65430: yo, 65390: yo, 12425: ra, 12521: ra, 65431: ra, 12426: ri, 12522: ri, 65432: ri, 12427: ru, 12523: ru, 65433: ru, 12428: re, 12524: re, 65434: re, 12429: ro, 12525: ro, 65435: ro, 12430: wa, 12431: wa, 12526: wa, 12527: wa, 65436: wa, 12432: wi, 12528: wi, 65394: i, 12433: we, 12529: we, 65386: we, 12434: wo, 12530: wo, 12435: nn, 12531: nn, 65437: nn, 12436: vu, 12532: vu, 65395: u, 65438: "", 65439: "", 12443: "", 12444: ""
  };

    return (input) => {
      if (!input) return "";
      let result = "";
      for (const char of input) {
        const code = char.codePointAt(0);
        result += (AIMAI_MAP[code] !== undefined) ? AIMAI_MAP[code] : char;
      }
      return result;
    };
  })();

  const applyFilters = () => {
    const query = input.value;
    const filterGroup = document.querySelector("." + cfg.CLASSES.FILTER_GROUP);
    const activeBtn = filterGroup?.querySelector("." + cfg.CLASSES.ACTIVE);
    const platform = activeBtn?.dataset.platform || "all";

    cards.forEach((el) => {
      const text = el.getAttribute(cfg.ATTRS.SEARCH_TEXT) || "";
      const cardPlatform = el.dataset.platform;
      const id = cardId(el);
      const hidden = id !== null && isHidden(id);
      const fav = id !== null && favorites.has(id);

      const isPlatformMatch = platform === "all" || platform.includes(cardPlatform);

      const isSearchMatch = (() => {
        if (!query) return true;

        const evaluate = (q) => {
          const stack = [[]];
          for (let i = 0; i < q.length; i++) {
            const char = q[i];
            if (char === "(") {
              stack.push([]);
            } else if (char === ")" && stack.length > 1) {
              const res = evalGroup(stack.pop());
              stack[stack.length - 1].push(res ? "__T__" : "__F__");
            } else {
              let j = i;
              while (j < q.length && q[j] !== "(" && q[j] !== ")") j++;
              stack[stack.length - 1].push(q.slice(i, j));
              i = j - 1;
            }
          }
          while (stack.length > 1) {
            const last = stack.pop();
            stack[stack.length - 1].push(...last);
          }
          return evalGroup(stack[0]);
        };

        const evalGroup = (parts) => {
          const s = parts.join("");
          const orGroups = s.split("|").map((g) => g.trim()).filter(Boolean);
          return orGroups.some((group) => {
            const tokens = group.split(/\s+/).filter((t) => t !== "-");
            const must = tokens.filter((t) => !t.startsWith("-") && t.length > 0);
            const not = tokens.filter((t) => t.startsWith("-") && t.length > 1).map((t) =>
              t.slice(1)
            );

            const check = (t) => {
              if (t === "__T__") return true;
              if (t === "__F__") return false;

              try {
                const pattern = aimaiRegex(t);
                return new RegExp(pattern, "i").test(text);
              } catch (e) {
                return text.includes(t);
              }
            };

            return must.every(check) && !not.some(check);
          });
        };

        return evaluate(query);
      })();

      const isFavMatch = !favoritesOnly || fav;
      // Show-hidden mode shows ONLY hidden cards (not everything with
      // the hidden ones muted): unhiding a card makes it leave this
      // view at once. Otherwise hidden cards are excluded.
      const visible = isPlatformMatch && isSearchMatch && isFavMatch && (showHidden ? hidden : !hidden);
      el.classList.toggle(cfg.CLASSES.HIDDEN, !visible);
      // In show-hidden mode every visible card is a hidden one; keep
      // it muted so the visitor can tell it apart and unhide it.
      el.classList.toggle(cfg.CLASSES.HIDDEN_CARD, visible && hidden);
    });

    syncCardControls();

    if (resultCount) {
      let visible = 0;
      cards.forEach((el) => {
        if (!el.classList.contains(cfg.CLASSES.HIDDEN)) visible++;
      });
      resultCount.textContent = `${visible}件表示中`;
    }
  };

  // Debounce typing: filtering 759 cards with a regex per card on every
  // keystroke is the slowest part of the page, so wait 150 ms after the
  // last keystroke before filtering. The native clear button ("search"
  // event) and filter-button clicks still apply immediately.
  let debounceTimer = null;
  const debouncedApplyFilters = () => {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 150);
  };
  input.addEventListener("input", debouncedApplyFilters);
  // type="search" inputs fire "search" when the native clear button is used.
  input.addEventListener("search", applyFilters);

  const filterGroup = document.querySelector("." + cfg.CLASSES.FILTER_GROUP);
  filterGroup?.addEventListener("click", (e) => {
    const btn = e.target.closest("." + cfg.CLASSES.FILTER_BTN);
    if (!btn) return;

    filterGroup.querySelectorAll("." + cfg.CLASSES.FILTER_BTN).forEach((b) => {
      b.classList.remove(cfg.CLASSES.ACTIVE);
      b.setAttribute("aria-pressed", "false");
    });
    btn.classList.add(cfg.CLASSES.ACTIVE);
    btn.setAttribute("aria-pressed", "true");
    applyFilters();
  });

  // Favorites filter and show-hidden are toggles independent of the
  // platform filter, so they compose with it instead of replacing it.
  const favFilterBtn = document.getElementById(cfg.IDS.FAV_FILTER);
  favFilterBtn?.addEventListener("click", () => {
    favoritesOnly = !favoritesOnly;
    favFilterBtn.classList.toggle(cfg.CLASSES.ACTIVE, favoritesOnly);
    favFilterBtn.setAttribute("aria-pressed", String(favoritesOnly));
    applyFilters();
  });

  const showHiddenBtn = document.getElementById(cfg.IDS.SHOW_HIDDEN_TOGGLE);
  showHiddenBtn?.addEventListener("click", () => {
    showHidden = !showHidden;
    showHiddenBtn.classList.toggle(cfg.CLASSES.ACTIVE, showHidden);
    showHiddenBtn.setAttribute("aria-pressed", String(showHidden));
    applyFilters();
  });

  favButtons.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (e && typeof e.stopPropagation === "function") e.stopPropagation();
      const id = Number(btn.dataset ? btn.dataset.id : NaN);
      if (!Number.isInteger(id)) return;
      if (favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      saveIdSet("favorites", favorites);
      applyFilters();
    });
  });

  hideButtons.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (e && typeof e.stopPropagation === "function") e.stopPropagation();
      const id = Number(btn.dataset ? btn.dataset.id : NaN);
      if (!Number.isInteger(id)) return;
      if (isHidden(id)) {
        hiddenRemove.add(id);
        hiddenAdd.delete(id);
      } else {
        hiddenAdd.add(id);
        hiddenRemove.delete(id);
      }
      saveIdSet("hiddenAdd", hiddenAdd);
      saveIdSet("hiddenRemove", hiddenRemove);
      applyFilters();
    });
  });

  // The stored override is mirrored to <meta name="color-scheme"> so
  // the browser's native UI follows it. The inline script in
  // template.html already applied it before first paint (FOUC
  // prevention); this keeps the control in sync afterwards. Default
  // stays "light": the system-default recommendation was deliberately
  // not adopted, to avoid changing the theme users see.
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');

  const applyTheme = (t) => {
    root.classList.add("theme-toggling");
    root.dataset.theme = t;
    if (metaColorScheme) metaColorScheme.content = t;
    void root.offsetWidth;
    root.classList.remove("theme-toggling");
    themeBtn.textContent = t === "light" ? "☀️" : "🌙";
    themeBtn.setAttribute("aria-pressed", String(t === "dark"));
    themeBtn.setAttribute("aria-label", t === "light" ? "ダークテーマに切り替え" : "ライトテーマに切り替え");
  };

  themeBtn.addEventListener("click", () => {
    const next = (storeGet("theme") ?? "light") === "light" ? "dark" : "light";
    storeSet("theme", next);
    applyTheme(next);
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "theme") applyTheme(e.newValue ?? "light");
  });

  applyTheme(storeGet("theme") ?? "light");

  // Apply the default-hidden list (and any stored choices) on load:
  // without this, default-hidden cards would show until the first
  // keystroke or filter click.
  applyFilters();
})();

# dwango-fc-catalog — Channel Catalog

A static fanclub channel catalog. It fetches channel lists from the
fanclub platforms (nicochannel / Sheeta / Qlover / Sapocia / Audee /
Bayfm) plus a list of custom domains, then builds a searchable,
filterable, theme-switchable site, published with GitHub Pages.

The site has a Japanese fuzzy (あいまい) kana search — hiragana and
katakana match each other — with AND / OR (`|`) / NOT (`-`) /
parentheses, platform filter buttons, a light/dark theme toggle,
per-card favorite / hide controls (stored in the visitor's browser),
and lazy-loaded images.

## Data handling

Favorites and hides are saved only in your browser (`localStorage`).
Nothing is sent to a server, and they are not synced across devices
or browsers.

## Run locally

Requires Node.js 24 or later (TypeScript runs natively via type
stripping — there is no compile step).

```sh
pnpm install
pnpm test        # unit tests (node:test)
pnpm build       # fetch channels -> channels.json, build dist/
pnpm start       # serve dist/ at http://localhost:8080/
```

# CLAUDE.md — AI Timeline

Instructions for any assistant (or person) editing this repository.

## Standing rules from the owner

1. **The last page is always the references page.** `sources.html` (“Sources & Further Reading”) is the final page:
   it is the last internal page linked from the header of `index.html`, and it must list every source used. Every
   event's `src` is listed automatically by `tools/build.js`; when a change relies on any other source (a book, a
   dataset, a similar project, a tool), add it to `GENERAL` in `tools/build.js` in the same commit.
   `tools/check.js` fails if a source is missing or if the sources link is not last.
   The owner wants this for every guide site they build.
2. **The appearance/theme selector is a paint-palette icon, icon only**: no text label beside it, and never “Aa”.
   It is `#prefsOpen` (class `palette-ic`) on both pages; the popover lives in `assets/js/tl-prefs.js`.
   `tools/check.js` enforces this.
3. Be creative and visual. The site should amaze, not just scroll: the Loom, Spiral, Story, Chronicle and
   Superpowers views are the standard to keep to.

## Content rules

- One moment = one object in one `assets/data/d-*.js` file (schema in README.md). Ids are lowercase-hyphenated
  and never change (they are URLs: `#e-<id>`).
- `from` lists only earlier moments (same year at most). The checker rejects later ones and cycles.
- Use the most precise date the source supports. 2025–2026 moments must be checked against the organisation's own
  announcement where one exists.
- `w: 3` is for landmarks only (about one in seven moments).
- Superpower levels (0 Absent … 5 Frontier) are editorial; every step needs a note saying why.
- Story threads list ids in chronological order.
- Dimension colours come from a fixed, validated eight-slot palette (`--c-*` in `assets/css/tl.css`, light and
  dark steps); Machine Learning is the neutral root thread. Never add a ninth hue: a new dimension needs a new
  shape and a decision about which slot it shares.

## Build and check

```bash
node tools/build.js         # regenerate sources.html and llms.txt after any data change
node tools/check.js         # data, lineage, superpowers, threads, page rules
node tools/test.js          # tl-core.js functions
node tools/smoke.js         # headless browser over every view and tab (Playwright + Chromium)
```

CI runs all four (`.github/workflows/check.yml`; the build runs with `--check`). GitHub Pages serves the branch as
is (`.nojekyll`, no build step).

## Layout

- `index.html` loads, in order: data (`meta.js`, `d-*.js`, `powers.js`, `threads.js`), then `tl-prefs.js`,
  `tl-core.js`, `tl-views.js`, `tl-ui.js`. `tools/load.js` reads that order, so the tools see what the page sees.
- `tl-core.js` is pure (no DOM) and tested. `tl-views.js` holds the five views; each is a factory returning
  `{build, update, schedule, highlight, show, destroy}`. `tl-ui.js` owns state (`TLApp.S`), tabs, context
  controls, drawer, tooltip, search and hash routing.
- The theme attribute is `data-look` (not `data-theme`, which an embedding host may set); “Auto” follows the
  host's `data-theme` or the system setting.
- Hash routes are plain `#name`: a tab id, a view id, or `e-<event id>`.

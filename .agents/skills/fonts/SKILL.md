---
name: fonts
description:
  "Use when adding, replacing, subsetting, registering, or documenting app fonts. Covers font roles,
  fallback order, provenance records, and glyph coverage."
---

# App fonts

The runtime `--font-sans` fallback order is defined in `projects/app/src/global.css`. The app
registers bundled faces in `projects/app/src/client/ui/SplashScreen.tsx`.

| Font                | Use                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| National Park       | First choice for the app sans-serif stack.                                                                   |
| MiSans, MiSans L3   | Primary Simplified Chinese sans-serif fallback faces in the app stack.                                       |
| Noto Sans SC        | Sans-serif fallback for radicals and stroke glyphs missing from MiSans.                                      |
| Pinyinly Components | Project-specific component glyphs.                                                                           |
| Plangothic P2       | Sans-serif Chinese Mainland GB fallback for rare CJK Unified Ideographs Extensions (e.g. `𰃮` in CJK Ext G). |

Glyph coverage varies across platforms and font families, so the app bundles subsets from several
source fonts instead of relying on platform fonts or bundling each entire font. The `has font glyph`
test in `projects/app/test/dictionary.test.ts` verifies every wiki character exists in at least one
source font and that each subset contains the exact set of assigned glyphs (neither missing nor
extra glyphs). `projects/app/test/assets/fonts.test.ts` checks that the `--font-sans` cascade in
`global.css`, `SplashScreen.tsx`, and `test/helpers.ts` stay in sync, and
`projects/app/test/assets/fonts.browser.test.tsx` verifies actual browser CSS font resolution (plus
a local macOS screenshot specimen). At runtime, the registered faces form the `--font-sans` fallback
chain. Project-specific component glyphs not supplied by the earlier sans fonts come from Pinyinly
Components.

Keep each source font and its `.subset.ttf` file together. The `has font glyph` test reports the
`fonttools subset` command needed when a subset is missing glyphs.

Every vendored font directory must also contain a valid `pyly-vendor.json` provenance record. The
app validates these records with `projects/app/test/assets/vendor.test.ts`.

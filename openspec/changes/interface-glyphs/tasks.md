## 1. Table and builder

- [x] 1.1 Failing unit tests `tests/unit/hud/glyphs.test.ts`: counts (1, 1, 8, 6, 7), live area, one stroke, one accent, distinct station and map glyphs, fallback for an unknown station kind
- [x] 1.2 `src/game/hud/glyphs.ts` and `debug/glyphs.css`: table and builder on top of `buildIcon`; draw the 8 station glyphs
- [x] 1.3 Draw the 6 map glyphs and the 7 hotbar glyphs (4 slot, 3 state)
- [x] 1.4 Draw the symbol and the wordmark (6 letters, one glitch cut)

## 2. Redraws

- [x] 2.1 Browser test `tests/browser/glyphRaster.browser.test.ts`: rasterise the 7 icons at 24 px, ink 8 to 30 percent, longer side at least 16, siblings differ at least 12 percent
- [x] 2.2 Retain the 7 existing drawings in `src/game/hud/itemIcons.ts` because 2.1 and the existing `tests/unit/hud/itemIcons.test.ts` pass

## 3. In the interface

- [x] 3.1 Failing browser tests: title symbol and heading text, station header glyph, hotbar state glyphs, legend uses the radar's path data
- [x] 3.2 Wire the glyphs into `menus.ts`, `stations/index.ts`, `actionDock.ts`, `minimap/icons.ts` and the legend

## 4. Review

- [x] 4.1 `src/game/hud/debug/glyphsTab.ts` and its entry in `debug/console.ts`: the 30-row sheet
- [x] 4.2 Capture the sheet and the title, one station and the hotbar at 2x into `review/`
- [ ] 4.3 Owner signs off the glyph set and decides whether the wordmark replaces the Bodoni text

# Verification for interface-glyphs

[Review sheet](../../../../docs/engineering/media/glyphs/sheet.png) · [Title](../../../../docs/engineering/media/glyphs/title.png) · [Merchant](../../../../docs/engineering/media/glyphs/merchant.png) · [Action dock](../../../../docs/engineering/media/glyphs/hotbar.png) · [Atlas key](../../../../docs/engineering/media/glyphs/atlas-key.png)

The alternate wordmark is only visible in the debug console. The title still uses Bodoni.
Capture the fixtures at twice the CSS size with `VITE_GLYPH_SHOTS="$PWD/review/glyphs" npm run test:browser -- itemIcons mapKey`.
The owner approved the glyphs with the existing Bodoni title on 23 December.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Live area | `tests/unit/hud/glyphs.test.ts` | Collex-18o | PASS 2026-12-23. All 22 square drawings and the six letter groups stay inside their cells. |
| One stroke, one accent | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. 90 SVGs use currentColor and a 1.25 stroke with at most one accent. |
| Decorative | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. All 90 SVGs are hidden from assistive technology and cannot take focus. |
| Symbol on the title | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. The symbol replaced the wave and the heading still reads COLLEX. |
| Wordmark geometry | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. Six COLLEX groups fit a 144 by 24 viewBox. |
| Glitch cut | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. The C halves have a 2-unit horizontal offset and a 1-unit gap at y=14 including square caps. |
| One per kind | `tests/unit/hud/glyphs.test.ts` | Collex-18o | PASS 2026-12-23. The eight station kinds have unique paths. |
| Panel header | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. The 24 px merchant drawing survives an HP change and preserves the full title. |
| New station kind | `tests/unit/hud/glyphs.test.ts` | Collex-18o | PASS 2026-12-23. Unknown names and inherited object keys use the generic marker. |
| Legend matches the radar | `tests/browser/mapKey.browser.test.ts` | Collex-18o | PASS 2026-12-23. All six canvas markers matched their SVG paths pixel for pixel at 24 px. Both legends showed 16 px station symbols and updated their names after an outpost change. The exit has no station panel title, so its label reads OUTPOST EXIT. |
| Distinct outlines | `tests/browser/glyphRaster.browser.test.ts` | Collex-18o | PASS 2026-12-23. All 15 pairs of 16 px raster masks differed by at least 12% of the union. |
| Unexplored is dashed | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. Dashed path and no accent. |
| Stim slot with no stims | `tests/browser/hudPolish.browser.test.ts` | Collex-18o | PASS 2026-12-23. The empty symbol, dim state and accessible STIM label persist at zero. Health updates caused no slot mutations. |
| Dodge cooling | `tests/browser/hudPolish.browser.test.ts`, `tests/unit/game/dodgeIndicator.test.ts` | Collex-18o | PASS 2026-12-23. A real roll left enough energy for another dodge. The indicator stayed unavailable until cooldown ended. |
| Compact layout | `tests/browser/hudPolish.browser.test.ts` | Collex-18o | PASS 2026-12-23. Four slot glyphs remain visible at 640×360. The labels are visually hidden and the shortened weapon name remains available. |
| Ink coverage | `tests/browser/glyphRaster.browser.test.ts` | Collex-18o | PASS 2026-12-22 at 72a5e599 — All seven SVGs rasterised in Chromium at 24 px with 8 to 30 percent alpha-weighted coverage and a longer side at least 16 pixels at half opacity. |
| Siblings differ | `tests/browser/glyphRaster.browser.test.ts` | Collex-18o | PASS 2026-12-22 at 72a5e599 — Both shotgun and rifle pairs differ by at least 12 percent of their combined ink at 24 px, using the absolute alpha difference over the pixel-wise union. |
| Old rules hold | `tests/unit/hud/itemIcons.test.ts` | Collex-18o | PASS 2026-12-22 at 72a5e599 — The original item icon unit suite passed unchanged, including live area and stroke rules. |
| Sheet lists everything | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. 30 unique names, each at 24, 48 and 96 px. |
| No requests | `tests/browser/itemIcons.browser.test.ts` | Collex-18o | PASS 2026-12-23. Chromium recorded zero new resources while the tab opened. |

Owner review 2 on 23 December 2026 — Approved. Keep the glyphs and existing Bodoni title.

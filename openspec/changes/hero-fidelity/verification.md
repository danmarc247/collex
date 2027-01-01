# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Both levels in budget | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | Passed 2026-12-30: k04 9,102 and k04_portrait 31,914 triangles |
| Whole figure without holes to the inside | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | Passed 2026-12-30 |
| No armour parts | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | Passed 2026-12-30 |
| Nothing at boot | `tests/unit/hud/rigViewport.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Tier decides | `tests/unit/hud/rigFigure.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| First picture is complete | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Portrait missing | `tests/unit/hud/rigFigure.test.ts`, `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Frame changes its size | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| Gloves at the wrists | `tests/unit/hud/rigFigure.test.ts` | Collex-gx74.5 | Passed 2026-12-30 |
| Budget and proportions | `tests/browser/actors.browser.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| Own light spares the figure | `tests/browser/playerLight.browser.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| Every weapon class | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.5 | Passed 2026-12-30 (WebGL 2) |
| Play goes first | `tests/unit/hud/rigPreload.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Prepared figure | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Opened before everything is ready | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Device decides how much is prepared | `tests/unit/hud/rigPreload.test.ts` | Collex-gx74.3 | Passed 2026-12-30 |
| Few strips on real edges | `tests/unit/engine/heroStrips.test.ts` | Collex-gx74.1 | Passed 2026-12-30 |
| Every strip holds its light | `tests/unit/engine/heroStrips.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| A lamp draws one streak on a polished part | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| The streak travels | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| Lamps on a white floor | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | Passed 2026-12-30 |
| One hard lamp | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| The streak travels while the figure turns | `tests/unit/hud/rigStudio.test.ts`, `tests/browser/lampBars.browser.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| Figure fills the frame | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| Materials lie apart | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| Alive at rest | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | Passed 2026-12-30 |
| Values in sight | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | Passed 2026-12-30 with `column.build` in `panel.ts` |
| Order for keys and screen readers | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | Passed 2026-12-30 with `column.build` in `panel.ts` |
| Largest size and touch width | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | Passed 2026-12-30 with `column.build` in `panel.ts` |
| Legs in layers | `tests/unit/content/heroFigure.test.ts`: the shells of the portrait by paint, side and size | Collex-gx74.4 | Passed 2026-12-30 |
| Edge in the palette of the Zone | `tests/unit/hud/rigStudio.test.ts`: accent of the Zone, then the colour of the warning | Collex-gx74.4 | Passed 2026-12-30 |
| Still with reduced motion | `tests/unit/hud/rigStudio.test.ts`: camera, weapon and figure | Collex-gx74.4 | Passed 2026-12-30 |

## 1 January 2027

Local comparisons are `review/2026-12-30/hero/inventory-before-after.png` and `review/2026-12-30/hero/play-before-after.png`. Both views use the same skeleton. The combined build passed the browser checks for the character screen and character sheet fit. The updated high-density timings in the hero-motion report include the rest of the scene and do not isolate the cost of the hero.

### Release check on 1 January 2027

`npm run verify` passed on `c0eeef8c1`. There were 9,940 unit, 1,967 Chromium and 110 end-to-end passes, with 13 unit and 103 browser cases skipped. The trace check covered 326 rows with no gaps. The deployed models match the build in the Dreadnought and court stand-in samples.

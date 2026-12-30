# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Both levels in budget | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | k04 9,102 and k04_portrait 31,914 triangles, 30 Dec 2026 |
| Whole figure without holes to the inside | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | passed 30 Dec 2026 |
| No armour parts | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | passed 30 Dec 2026 |
| Nothing at boot | `tests/unit/hud/rigViewport.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| Tier decides | `tests/unit/hud/rigFigure.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| First picture is complete | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | 17 of 17 in the file passed 30 Dec 2026 |
| Portrait missing | `tests/unit/hud/rigFigure.test.ts`, `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| Frame changes its size | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Gloves at the wrists | `tests/unit/hud/rigFigure.test.ts` | Collex-gx74.5 | passed 30 Dec 2026 |
| Budget and proportions | `tests/browser/actors.browser.test.ts` | Collex-gx74.2 | 40 passed, 3 captures skipped, 30 Dec 2026 |
| Own light spares the figure | `tests/browser/playerLight.browser.test.ts` | Collex-gx74.2 | passed 30 Dec 2026 |
| Every weapon class | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.5 | 17 of 17 in the file passed 30 Dec 2026 (WebGL 2) |
| Play goes first | `tests/unit/hud/rigPreload.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| Prepared figure | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | 19 of 19 in the file passed 30 Dec 2026 |
| Opened before everything is ready | `tests/browser/rigViewport.browser.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| Device decides how much is prepared | `tests/unit/hud/rigPreload.test.ts` | Collex-gx74.3 | passed 30 Dec 2026 |
| Few strips on real edges | `tests/unit/engine/heroStrips.test.ts` | Collex-gx74.1 | passed 30 Dec 2026 |
| Every strip holds its light | `tests/unit/engine/heroStrips.test.ts` | Collex-gx74.2 | passed 30 Dec 2026 |
| Legs in layers | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.1 | passed 30 Dec 2026 |
| A lamp draws one streak on a polished part | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | passed 30 Dec 2026 |
| The streak travels | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | passed 30 Dec 2026 |
| Lamps on a white floor | `tests/browser/lampBars.browser.test.ts` | Collex-gx74.2 | passed 30 Dec 2026 |
| One hard lamp | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Edge in the palette of the Zone | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| The streak travels while the figure turns | `tests/unit/hud/rigStudio.test.ts`, `tests/browser/lampBars.browser.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Figure fills the frame | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Materials lie apart | `tests/unit/content/heroFigure.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Alive at rest | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Still with reduced motion | `tests/unit/hud/rigStudio.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 |
| Values in sight | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 with `column.build` in `panel.ts` |
| Order for keys and screen readers | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 with `column.build` in `panel.ts` |
| Largest size and touch width | `tests/browser/characterSheetFit.browser.test.ts` | Collex-gx74.4 | passed 30 Dec 2026 with `column.build` in `panel.ts` |

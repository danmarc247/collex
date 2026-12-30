# Verification

One row per scenario. Rows of the other capabilities are added by the tasks that build them.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Over budget | `tests/unit/engine/adaptiveResolution.test.ts`, `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Class mapping | `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Boss budget is one number | `tests/unit/actors/meshBar.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Edge on the largest level | `tests/unit/view/paint/paintLayer.test.ts`, `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Rim and middle | `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Drying | `tests/unit/view/paint/paintLayer.test.ts`, `tests/browser/floorPaint.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Thirty kills | `tests/unit/view/paint/paintLayer.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Interactive at once | `tests/browser/hudMotion.browser.test.ts`: "opening the inventory is visible and focusable immediately, even while animating" | Collex-xohe.13 | Passed 2026-12-30. |
| Rapid toggling | `tests/browser/kineticUi.browser.test.ts`: "Rapid dialog toggle ends prior movements" | Collex-xohe.13 | Passed 2026-12-30. |
| Test mode | `tests/browser/menuMotion.browser.test.ts`: "test mode: every menu is complete in its first frame and nothing moves" | Collex-xohe.13 | Passed 2026-12-30. |
| Setting on | `tests/browser/hudMotion.browser.test.ts`: "reduced motion starts no animation" | Collex-xohe.13 | Passed 2026-12-30. |
| Screen motion off | `tests/browser/screenMotion.browser.test.ts`: "the reduced-motion setting turns it off for opening and closing" | Collex-xohe.13 | Passed 2026-12-30. |
| Menu opens | `tests/browser/screenMotion.browser.test.ts`: "a menu comes in within 200 ms and is focusable from the first frame"; the edges `tests/browser/menuMotion.browser.test.ts`: "a panel comes from the edge it belongs to: a station from the right, the bag from the dock below" | Collex-xohe.13 | Passed 2026-12-30. |
| Title screen | `tests/browser/screenMotion.browser.test.ts`: "the title screen keeps its own entrance and only closes with the shared motion" | Collex-xohe.13 | Passed 2026-12-30. |
| Other style | `tests/browser/screenMotion.browser.test.ts`: "another style replaces the motion of every panel, and nothing travels" | Collex-xohe.13 | Passed 2026-12-30. |
| Style from the address | `tests/browser/screenMotion.browser.test.ts`: "the address can try a style; unknown names keep the default" | Collex-xohe.13 | Passed 2026-12-30. |
| Menu closes | `tests/browser/screenMotion.browser.test.ts`: "a closing menu is closed at once, goes back without pointer input and is then gone" | Collex-xohe.13 | Passed 2026-12-30. |
| Reopened while closing | `tests/browser/screenMotion.browser.test.ts`: "reopening while it closes shows the menu at once with only the opening motion" | Collex-xohe.13 | Passed 2026-12-30. |
| Selecting another item | `tests/browser/menuMotion.browser.test.ts`: "another item in the bag: its values count, its card cross-fades, the rest of the panel stands still", "the selection mark travels from the old item to the new one and the state is right at once" | Collex-xohe.13 | Passed 2026-12-30. Frames: `review/2026-12-30/menus-after/bag-select.jpg`. |
| Quick keys | `tests/browser/menuMotion.browser.test.ts`: "one panel closed and another opened within 100 ms: the second is usable at once, nothing of the first remains" | Collex-xohe.13 | Passed 2026-12-30. |
| Reduced motion | `tests/browser/menuMotion.browser.test.ts`: "the setting: every menu is complete in its first frame and nothing moves", "test mode: every menu is complete in its first frame and nothing moves" | Collex-xohe.13 | Passed 2026-12-30, seven menus each. |
| Proportions of every walking figure | `tests/unit/actors/leanProportions.test.ts`, `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Surfaces of a body | `tests/unit/actors/minorFigureFiles.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Cost of a crowd | `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Sector I has bodies | `tests/unit/actors/minorFigureFiles.test.ts`, `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Outlines differ | `tests/browser/glyphRaster.browser.test.ts`, `tests/browser/minorFigures.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Each named enemy shows its kit | `tests/browser/enemyKits.browser.test.ts`: "a runner is a noir_runner, in every zone" and the rows of all Sectors | Collex-xohe | Passed 2026-12-30 |
| Sector II archetype decides | `tests/browser/enemyKits.browser.test.ts`: "in Sector II the simulation names the enemy: a large Proxy Frame is a brute" | Collex-xohe | Passed 2026-12-30 |
| Kits come and go with the zone | `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Kit file missing | `tests/browser/enemyKits.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |
| White Zones | `tests/unit/level/surfaceHarmony.test.ts`, `tests/unit/view/kitLook.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Every Zone has a palette | `tests/unit/level/surfaceHarmony.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Hues of a Zone | `tests/unit/level/surfaceHarmony.test.ts` | Collex-xohe | Passed 2026-12-30 |
| Warning on a neon floor | `tests/browser/neonFloor.browser.test.ts` | Collex-xohe | Passed 2026-12-30 |

Checked beyond the scenarios:

- Over budget, Class mapping, Boss budget is one number: `tests/unit/actors/meshBar.test.ts` Passed 2026-12-30

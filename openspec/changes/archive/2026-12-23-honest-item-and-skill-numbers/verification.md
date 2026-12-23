# Verification for honest-item-and-skill-numbers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sheet equals fight | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — The level 30 marksman with passives and a calibration 10 rifle matched the mean of 200 noncritical hits within 2%. |
| Chassis change | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A bench respec to Arc Technician changed the next HUD read and all displayed stats matched the live character. |
| Calibrated weapon | `tests/unit/hud/itemComparison.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A 25 damage candidate replacing a 20 damage weapon at calibration 10 showed a loss of 7. Before the fix it showed a gain of 5. |
| Conditional affix | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.7 | PASS 2026-12-23 — Standing still bonus stays separate from all four unconditional values. |
| Comparison is true | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.7 | PASS 2026-12-23 — Equipping the item yields the predicted sheet values. |
| Weapon swap | `tests/unit/sim/loadoutPreview.test.ts` | Collex-9j8h.6 | PASS 2026-12-23 — The new skill damage matches the simulated hit after a weapon upgrade. |
| Not enough Tape | `tests/browser/itemInspector.browser.test.ts` | Collex-9j8h.8 | PASS 2026-12-23 — The selected upgrade shows 12 Alloy & Bolts and 3 missing at 9. At 12 it accepts one calibration and blocks again at 9. |
| Range contains the value | `tests/browser/itemInspector.browser.test.ts` | Collex-9j8h.8 | PASS 2026-12-23 — Selected 1,000 seeded bag items. Every displayed interval enclosed its roll and matched the affix on that line. |
| Several hits per attack | `tests/unit/sim/loadoutPreview.test.ts` + `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/sim/loadoutPreview.test.ts`; `vitest run tests/unit/hud/itemComparison.test.ts` |
| Vendor below its level | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Reforge above the rarity limit | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Ailments left out | `tests/unit/hud/itemComparison.test.ts` + `tests/browser/characterScreen.browser.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 0eceabe) — `vitest run tests/unit/hud/itemComparison.test.ts`; `vitest run -c vitest.browser.config.ts tests/browser/characterScreen.browser.test.ts` |

## Live inventory verification on 23 December 2026

The prop table inspector used the Scrip balance to decide whether to refresh.
The new Chromium test reproduced the stale refusal after a balance increase
from 9 to 12 Alloy & Bolts. The inspector now tracks the currency used for
calibration at the prop table and Scrip for rerolls at the dubbing station.

The focused run passed 91 unit tests across sheet numbers, loadout previews,
comparisons, prices and character math. All 57 Chromium cases passed across
the item inspector, character screen, outpost services and hub services.

## Consolidated verification, 23 December 2026

The full `npm run verify` at `614720f0` included this implementation and passed all 104 Playwright tests (recorded in Collex-lirm). The focused regression run at `5bc1fef2` covered the scenario files above and related changes. The counts below are totals across the batch. These later checks did not rerun Playwright.

```text
Unit       Test Files 47 passed (47)   Tests 556 passed (556)
Chromium   Test Files 19 passed (19)   Tests 284 passed (284)
```

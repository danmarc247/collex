# Verification for honest-item-and-skill-numbers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sheet equals fight | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — The level 30 marksman with passives and a calibration 10 rifle matched the mean of 200 noncritical hits within 2%. |
| Chassis change | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A bench respec to Arc Technician changed the next HUD read and all displayed stats matched the live character. |
| Calibrated weapon | `tests/unit/hud/itemComparison.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A 25 damage candidate replacing a 20 damage weapon at calibration 10 showed a loss of 7. Before the fix it showed a gain of 5. |
| Conditional affix | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Comparison is true | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Weapon swap | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Not enough Tape | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Range contains the value | `tests/browser/affixRanges.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — Chromium rendered 1,000 seeded equipment cards spanning six tiers and all six slots. Every affix matched the displayed value and lay inside the visible minimum and maximum. |
| Several hits per attack | `tests/unit/sim/loadoutPreview.test.ts` + `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/sim/loadoutPreview.test.ts`; `vitest run tests/unit/hud/itemComparison.test.ts` |
| Vendor below its level | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Reforge above the rarity limit | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Ailments left out | `tests/unit/hud/itemComparison.test.ts` + `tests/browser/characterScreen.browser.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 0eceabe) — `vitest run tests/unit/hud/itemComparison.test.ts`; `vitest run -c vitest.browser.config.ts tests/browser/characterScreen.browser.test.ts` |

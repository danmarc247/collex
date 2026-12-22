# Verification for honest-item-and-skill-numbers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sheet equals fight | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — The level 30 marksman with passives and a calibration 10 rifle matched the mean of 200 noncritical hits within 2%. |
| Chassis change | `tests/unit/sim/sheetNumbers.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A bench respec to Arc Technician changed the next HUD read and all displayed stats matched the live character. |
| Calibrated weapon | `tests/unit/hud/itemview.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — A 25 damage candidate replacing a 20 damage weapon at calibration 10 showed a loss of 7. Before the fix it showed a gain of 5. |
| Conditional affix | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Comparison is true | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Weapon swap | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Not enough Tape | Planned check in `tests/unit/sim/sheetNumbers.test.ts` | Collex-lmux | Pending |
| Range contains the value | `tests/browser/affixRanges.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at b0eae204 — Chromium rendered 1,000 seeded equipment cards spanning six tiers and all six slots. Every affix matched the displayed value and lay inside the visible minimum and maximum. |

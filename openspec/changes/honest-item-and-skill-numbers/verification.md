# Verification Traceability: honest-item-and-skill-numbers

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Sheet equals fight | `tests/unit/sim/loadoutPreview.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/sim/loadoutPreview.test.ts`: mean hit within 2 %, damage per second within 3 % |
| Several hits per attack | `tests/unit/sim/loadoutPreview.test.ts` + `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/sim/loadoutPreview.test.ts`; `vitest run tests/unit/hud/itemComparison.test.ts` |
| Chassis change | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/itemComparison.test.ts` |
| Calibrated weapon | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/itemComparison.test.ts` |
| Conditional affix | `tests/unit/hud/itemComparison.test.ts` + `tests/unit/sim/loadoutPreview.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/itemComparison.test.ts`; `vitest run tests/unit/sim/loadoutPreview.test.ts` |
| Comparison is true | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/itemComparison.test.ts` |
| Weapon swap | `tests/unit/sim/loadoutPreview.test.ts` + `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.6 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/sim/loadoutPreview.test.ts`; `vitest run tests/unit/hud/itemComparison.test.ts` |
| Not enough Tape | `tests/unit/hud/prices.test.ts` | Collex-9j8h.8 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Vendor below its level | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Reforge above the rarity limit | `tests/unit/hud/prices.test.ts` | Collex-9j8h.4 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/prices.test.ts` |
| Range contains the value | `tests/unit/hud/itemComparison.test.ts` | Collex-9j8h.8 | PASS (2026-12-22, rev 52efbb0) — `vitest run tests/unit/hud/itemComparison.test.ts`: 1,000 seeded items |
| Ailments left out | `tests/unit/hud/itemComparison.test.ts` + `tests/browser/characterScreen.browser.test.ts` | Collex-9j8h.7 | PASS (2026-12-22, rev 0eceabe) — `vitest run tests/unit/hud/itemComparison.test.ts`; `vitest run -c vitest.browser.config.ts tests/browser/characterScreen.browser.test.ts` |

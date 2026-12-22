# Verification Traceability: side-panel-fit

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Long panel at 1280x720 | `tests/browser/sidePanelFit.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/sidePanelFit.browser.test.ts` |
| Small window | `tests/browser/sidePanelFit.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/sidePanelFit.browser.test.ts` |
| Price by restock level | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Paid restock | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Not enough Scrip | `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run tests/unit/sim/outpostRestockPrice.test.ts` |
| Restock price shown and refused | `tests/browser/hubServices.browser.test.ts` | Collex-v4oz | PASS (2026-12-22, rev 9063844) — `vitest run -c vitest.browser.config.ts tests/browser/hubServices.browser.test.ts` |

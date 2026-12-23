# Verification Traceability: outpost2-honest-consumables

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub operator interaction and restock tier progression | `tests/unit/sim/sector2HubFoundry.test.ts` + `tests/unit/sim/act2FoundryHazards.test.ts` | Collex-rtwp | PASS (2026-12-22, rev 40d8c70) — `vitest run tests/unit/sim/sector2HubFoundry.test.ts`; `vitest run tests/unit/sim/act2FoundryHazards.test.ts`: tier 2 for Scrip in the live step; cheaper repairs and MK-II in the hub rules |
| Consumable without an effect of its own | `tests/unit/sim/sector2LiveIntegration.test.ts` + `tests/unit/sim/act2FoundryHazards.test.ts` | Collex-rtwp | PASS (2026-12-22, rev 40d8c70) — `vitest run tests/unit/sim/sector2LiveIntegration.test.ts`; `vitest run tests/unit/sim/act2FoundryHazards.test.ts` |
| Restock tier text | `tests/unit/hud/merchantRestockTier.test.ts` + `tests/browser/hubServices.browser.test.ts` | Collex-rtwp | PASS (2026-12-22, rev 40d8c70) — `vitest run tests/unit/hud/merchantRestockTier.test.ts`; `vitest run -c vitest.browser.config.ts tests/browser/hubServices.browser.test.ts` |

Owner review 6 on 23 December 2026 — Change approved once applied. Say “No gear in stock.” when stims are still available.

Decision 6 applied. The empty gear row now says “No gear in stock.” The funded stim remains enabled in the Chromium merchant test.

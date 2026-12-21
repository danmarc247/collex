# Verification Traceability: hub-outposts-2-to-5-services

Verified Outpost II (`hub_foundry`) test targets (Outposts 03–05 remain out of scope in this change slice):
- Unit suite: `tests/unit/sim/outpostServices.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`
- Browser suite: `tests/browser/hubServices.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Vendor escalating stock tier progression | `tests/unit/sim/outpostServices.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/hubServices.browser.test.ts` | Collex-bicn.1, Collex-bicn.2, Collex-bicn.7, Collex-bicn.9 | Outpost II PASSED 2026-12-21 (c7d0e8d+local); Outposts 03-05 UI deferred |
| Crafting bench recipe execution | `tests/unit/sim/outpostServices.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/hubServices.browser.test.ts` | Collex-bicn.3, Collex-bicn.8, Collex-bicn.9 | Outpost II PASSED 2026-12-21 (c7d0e8d+local); Outposts 03-05 UI deferred |
| Telemetry terminal sector status readout | `tests/unit/sim/outpostServices.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/hubServices.browser.test.ts` | Collex-bicn.4, Collex-bicn.5, Collex-bicn.6, Collex-bicn.9 | Outpost II PASSED 2026-12-21 (c7d0e8d+local); Outposts 03-05 UI deferred |

# Verification Traceability: sector2-hub-and-foundry-zones

Verified test targets:
- Unit suite: `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/sim/act2FoundryHazards.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/unit/sim/sector2Progress.test.ts`
- Browser suite: `tests/browser/foundryZones.browser.test.ts`, `tests/browser/hubServices.browser.test.ts` (`?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub operator interaction and restock tier progression | `tests/unit/sim/sector2HubFoundry.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/hubServices.browser.test.ts` | Collex-7vtc.1, Collex-7vtc.6, Collex-7vtc.7 | PASSED 2026-12-21 (c7d0e8d+local) |
| Thermal heat accumulation in sodium lightbox | `tests/unit/sim/act2FoundryHazards.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/foundryZones.browser.test.ts` | Collex-7vtc.2, Collex-7vtc.5, Collex-7vtc.8, Collex-7vtc.9 | PASSED 2026-12-21 (c7d0e8d+local) |
| Movement slowdown and slip on ferrofluid floors | `tests/unit/sim/act2FoundryHazards.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/foundryZones.browser.test.ts` | Collex-7vtc.3, Collex-7vtc.5, Collex-7vtc.8, Collex-7vtc.9 | PASSED 2026-12-21 (c7d0e8d+local) |
| Navigation and viscosity pacing in amber dew | `tests/unit/sim/act2FoundryHazards.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts`, `tests/browser/foundryZones.browser.test.ts` | Collex-7vtc.4, Collex-7vtc.5, Collex-7vtc.8, Collex-7vtc.9 | PASSED 2026-12-21 (c7d0e8d+local) |

# Verification Traceability: clean-layer-boundaries-architecture

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Simulation rejects three, engine, game, and browser globals | `tests/unit/sim-purity.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — Simulation purity and architecture tests passed. Dependency-cruiser found no engine, game or Three imports in simulation. |
| Engine never imports game modules or sim mutators | `tests/unit/architecture/boundaries.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — Dependency-cruiser and OPA found zero engine imports of game or simulation. Policy fixtures rejected both. |
| View layer has zero HUD imports and zero sim mutations | `tests/unit/architecture/boundaries.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Dependency-cruiser found no view imports of HUD. The view source scan found no simulation entry points or ECS writes. Hub render updates preserved run data. |
| Three imports in HUD are restricted to isolated preview adapter | `tests/unit/architecture/boundaries.test.ts` | Collex-7tlk | PASS 2026-12-22 at 8590ec3a — The hud-three-preview-only rule caught both debug imports before extraction. Dependency-cruiser and OPA passed after extraction. Library Lab passed in Chromium. |
| A new crossing between HUD, view and story is rejected | `tests/unit/architecture/layerRules.test.ts` | Collex-b6ru.8 | Vitest passed 2026-12-24, working tree on 6a32afdd. The OPA tests passed too, 50 of 50. |
| Only the session steps the simulation | `tests/unit/architecture/simTransport.test.ts` | Collex-b6ru.7 | Vitest passed 2026-12-24, working tree on 6a32afdd. The dependency-cruiser rule `game-uses-local-session` reported nothing. |
| Dependency-cruiser and OPA policies agree with zero violations | `tests/unit/architecture/layerRules.test.ts`, `tests/unit/architecture/boundaries.test.ts` | Collex-b6ru.9 | Vitest passed 2026-12-24, working tree on bd878a8f. Dependency-cruiser found no violation in 7,402 dependencies; 50 of 50 OPA tests passed. |

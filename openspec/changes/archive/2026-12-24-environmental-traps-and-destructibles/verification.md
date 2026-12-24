# Verification: Environmental Traps

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Slag canister detonates on damage and triggers chain reaction | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-ugt2.1 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Coolant conduit rupture slows player and enemies | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-ugt2.2 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Steam valve vents periodically on fixed step cadence | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-ugt2.3 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Crossing arc beacon triggers shock and lightning chain | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-ugt2.4 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Levels without hazards | `tests/unit/sim/traps-sector2-wiring.test.ts`, `tests/unit/sim/floorHazardPlacement.test.ts` | Collex-ugt2 | Vitest passed 2026-12-24, working tree on 6a32afdd. |
| Hazards are drawn where they are | `tests/browser/floorHazards.browser.test.ts`, `tests/browser/breakableHazards.browser.test.ts` | Collex-ugt2 | Vitest passed 2026-12-24, working tree on 6a32afdd. |

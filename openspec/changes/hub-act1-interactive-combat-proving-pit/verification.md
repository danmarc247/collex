# Verification: Ballistics & Calibration Proving Bay

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Select single standin target | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-1 | Unit test verifies single standin spawn and baseline HP. |
| Select armored elite target | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-1 | Unit test verifies armored elite defense and resistance profile. |
| Idle reset after three seconds | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-2 | Unit test advances sim 180 ticks without damage and confirms full HP restore. |
| Emit rolling DPS and hit stats | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-3 | Unit test asserts rolling 5s DPS calculation and SimEvent emission. |
| Prevent stimpack consumption and death | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-4 | Unit test simulates fatal damage in bay, confirming zero scrip loss and HP restoration. |
| Render hit-flash on damage | Planned browser test (`tests/browser/renderer.browser.test.ts`) | bd-proving-5 | Browser test checks TSL hit-flash emissive color on damage event. |
| Display HUD telemetry card | Planned e2e test (`tests/e2e/boot.spec.ts`) | bd-proving-6 | Playwright e2e screenshot verifies HUD card presence and active stats. |

# Verification: Ballistics & Calibration Proving Bay

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Select single standin target | `tests/unit/sim/provingBay.test.ts` | bd-proving-1 | Vitest passed 2026-12-22 at 80c6db36 — supports all 3 selectable configurations with expected target counts and defense profiles |
| Select armored elite target | `tests/unit/sim/provingBay.test.ts` | bd-proving-1 | Vitest passed 2026-12-22 at 80c6db36 — supports all 3 selectable configurations with expected target counts and defense profiles · applies armor/damage reduction, shield-first absorption, and 6-tick hit-flash |
| Idle reset after three seconds | `tests/unit/sim/provingBay.test.ts` | bd-proving-2 | Vitest passed 2026-12-22 at 80c6db36 — auto-resets dummy HP, shield, and lingering ailments after 180 idle steps, and resets immediately via console |
| Emit rolling DPS and hit stats | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-3 | Unit test asserts rolling 5s DPS calculation and SimEvent emission. |
| Prevent stimpack consumption and death | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-proving-4 | Unit test simulates fatal damage in bay, confirming zero scrip loss and HP restoration. |
| Render hit-flash on damage | Planned browser test (`tests/browser/renderer.browser.test.ts`) | bd-proving-5 | Browser test checks TSL hit-flash emissive color on damage event. |
| Display HUD telemetry card | Planned e2e test (`tests/e2e/boot.spec.ts`) | bd-proving-6 | Playwright e2e screenshot verifies HUD card presence and active stats. |

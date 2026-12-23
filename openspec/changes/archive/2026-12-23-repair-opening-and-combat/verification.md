# Verification for repair-opening-and-combat

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening route | `tests/unit/hud/conversation.test.ts`, `tests/unit/game/hubNameplates.test.ts`, `tests/e2e/zone0-tutorial-walk.spec.ts`, `tests/e2e/sector1-gate.spec.ts` | Collex-60ln.1 | PASS (2026-12-22, 3a8a765d+local) Vitest and Chromium WebGL 2 |
| Combat visibility | `tests/browser/floorHazards.browser.test.ts`, `tests/browser/markerContrast.browser.test.ts`, `tests/unit/view/wallVisibility/wallVisibility.test.ts` | Collex-60ln.2 | PASS (2026-12-22, 3a8a765d+local) Vitest and Chromium |
| Encounter pacing | `tests/unit/sim/riflePacing.test.ts`, `tests/unit/sim/bossFightLength.test.ts`, `tests/unit/sim/finaleLength.test.ts`, `tests/unit/sim/sector2LiveIntegration.test.ts` | Collex-60ln.3 | PASS (2026-12-22, 3a8a765d+local) Seeded scripted fights and Foundry integration |
| Resale | `tests/unit/sim/resaleLimits.test.ts` | Collex-60ln.4 | PASS (2026-12-22, 3a8a765d+local) Vend, upgrade, sell and character save round trip |

The connected Chromium walk equips the vest through Gear, opens the Outpost-04 gate and deploys to Corroded Noir. The affected Playwright files ran in groups of up to three under the shared checkout rules. The full browser suite passed on rerun after one transient drop-beam shader error. Real GPU performance and visual feel await owner review.

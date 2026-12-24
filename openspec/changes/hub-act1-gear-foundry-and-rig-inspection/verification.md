# Verification: Hub Sector 1 Gear Foundry and Rig Inspection

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Old rack state in a save | `tests/unit/sim/hubSprintAndRack.test.ts` | Collex-vgu4 | Vitest passed 2026-12-23 (working tree on c5f0b384), all rack save tests in the file |
| Rendering unlocked versus locked weapons | `tests/unit/engine/hubWeaponRack.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Verified the rack node materials, unlocked and dim bay attributes, and live calibration pips in the mounted Outpost-04 rack. |
| WebGL fallback compatibility | `tests/unit/engine/hubWeaponRack.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium rendered the mounted rack and its instanced indicators with forceWebGL enabled and no reported errors. |
| Stepping and interacting with the Rig Inspection Pad | `tests/unit/game/hubAccess.test.ts`, `tests/unit/game/hudSyncParts.test.ts` | Collex-4gps.5 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| One step beside the pad | `tests/unit/game/hubAccess.test.ts` | Collex-4gps.5 | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Triggering calibration upgrade feedback | `tests/unit/fx/calibrationCue.test.ts` | Collex-4gps.6 | Vitest passed 2026-12-24 (working tree on 6a32afdd): ring and sparks at the bench, still ring with Reduced motion, no mark when refused |
| Displaying stat delta in the HUD | `tests/browser/calibrationResult.browser.test.ts` | Collex-4gps.7 | Chromium passed 2026-12-24 (working tree on 6a32afdd) |
| Deterministic simulation step execution | `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Two seed-7 hub runs at 1/60 s reproduced all rack unlocks and pip states through two successful calibration commands. |

Look and sound: Debug → REVIEW `gear-bench`, not yet judged by eye or ear.

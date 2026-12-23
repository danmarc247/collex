# Verification: Hub Sector 1 Gear Foundry and Rig Inspection

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking a weapon class in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — validates via WeaponRackSchema with backward-compatible defaults and rejects out-of-range calibration · unlocks weapon classes idempotently without mutating prior state |
| Calibrating a weapon in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — calibrates weapons deterministically in [0, 15] and emits validated CalibrationPulseEvent payloads |
| Rendering unlocked versus locked weapons | `tests/unit/engine/hubWeaponRack.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Verified the rack node materials, unlocked and dim bay attributes, and live calibration pips in the mounted Outpost-04 rack. |
| WebGL fallback compatibility | `tests/unit/engine/hubWeaponRack.test.ts`, `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium rendered the mounted rack and its instanced indicators with forceWebGL enabled and no reported errors. |
| Stepping and interacting with the Rig Inspection Pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-pad-interaction | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Triggering calibration upgrade feedback | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-bench-particles | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Displaying stat delta in the HUD | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-hud-delta | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Deterministic simulation step execution | `tests/browser/levelView.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Two seed-7 hub runs at 1/60 s reproduced all rack unlocks and pip states through two successful calibration commands. |

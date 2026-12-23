# Verification: Hub Sector 1 Gear Foundry and Rig Inspection

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking a weapon class in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — validates via WeaponRackSchema with backward-compatible defaults and rejects out-of-range calibration · unlocks weapon classes idempotently without mutating prior state |
| Calibrating a weapon in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — calibrates weapons deterministically in [0, 15] and emits validated CalibrationPulseEvent payloads |
| Rendering unlocked versus locked weapons | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-rack-render | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| WebGL fallback compatibility | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-rack-webgl | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Stepping and interacting with the Rig Inspection Pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-pad-interaction | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Triggering calibration upgrade feedback | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-bench-particles | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Displaying stat delta in the HUD | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-hud-delta | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Deterministic simulation step execution | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | bd-hub-sim-determinism | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |

# Verification: Hub Act 1 Gear Foundry and Rig Inspection

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking a weapon class in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — validates via WeaponRackSchema with backward-compatible defaults and rejects out-of-range calibration · unlocks weapon classes idempotently without mutating prior state |
| Calibrating a weapon in sim | `tests/unit/sim/hubSprintAndRack.test.ts` | bd-hub-rack-sim | Vitest passed 2026-12-22 at 80c6db36 — calibrates weapons deterministically in [0, 15] and emits validated CalibrationPulseEvent payloads |
| Rendering unlocked versus locked weapons | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-rack-render | Playwright/Vitest browser run confirms correct silhouette shaders |
| WebGL fallback compatibility | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-rack-webgl | E2E screenshot and console log verify clean WebGL 2 fallback |
| Stepping and interacting with the Rig Inspection Pad | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-pad-interaction | Test verifies UI state transition to Rig Calibration view |
| Triggering calibration upgrade feedback | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-bench-particles | Particle system invocation verified via test hook |
| Displaying stat delta in the HUD | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-hud-delta | DOM inspection confirms floating stat delta element appears |
| Deterministic simulation step execution | Planned check in `tests/unit/sim/hubCalibrationBay.test.ts` | bd-hub-sim-determinism | Step hash comparison confirms 100% determinism |

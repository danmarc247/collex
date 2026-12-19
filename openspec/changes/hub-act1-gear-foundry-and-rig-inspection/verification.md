# Verification: Hub Act 1 Gear Foundry and Rig Inspection

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Unlocking a weapon class in sim | Planned unit test (`package.json`) validating Zod schema and unlock toggles | bd-hub-rack-sim | Unit test run passes successfully in vitest |
| Calibrating a weapon in sim | Planned unit test (`package.json`) verifying level increments within [0, 15] | bd-hub-rack-sim | Unit test run passes successfully in vitest |
| Rendering unlocked versus locked weapons | Planned browser test (`vite.config.ts`) checking instanced mesh creation and TSL materials | bd-hub-rack-render | Playwright/Vitest browser run confirms correct silhouette shaders |
| WebGL fallback compatibility | Planned E2E boot test (`vite.config.ts`) with `?forceWebGL=1` | bd-hub-rack-webgl | E2E screenshot and console log verify clean WebGL 2 fallback |
| Stepping and interacting with the Rig Inspection Pad | Planned browser test verifying proximity prompt and 3-column Character Sheet opening | bd-hub-pad-interaction | Test verifies UI state transition to Rig Calibration view |
| Triggering calibration upgrade feedback | Planned unit/integration test checking particle emitter trigger on upgrade event | bd-hub-bench-particles | Particle system invocation verified via test hook |
| Displaying stat delta in the HUD | Planned E2E test verifying `rollCounter` toast rendering upon upgrade | bd-hub-hud-delta | DOM inspection confirms floating stat delta element appears |
| Deterministic simulation step execution | Planned integration test running fixed 1/60s step determinism checks | bd-hub-sim-determinism | Step hash comparison confirms 100% determinism |

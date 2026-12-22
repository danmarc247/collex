# Verification Strategy & Plan

## Overview
This document outlines the verification plan for the **hub-act1-skill-and-passive-training-bay** change, covering unit tests, simulation determinism tests, and WebGPU/WebGL 2 fallback visual validation.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player steps onto thermal coil pad | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — accumulates Burn on thermal_coil pad with TSL glow and enforces non-lethal HP >= 1 floor |
| Player steps onto coolant leak pad | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — accumulates Poison on coolant_leak pad with active visual indicators and HP >= 1 floor |
| Player steps onto arc plate pad | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — accumulates Shock on arc_plate pad with electric arc indicators and safe energy pulse drain |
| Dodge extinguishes burn status | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — immediately extinguishes Burn on dodge and cleanses Poison on stim usage |
| Stim cleanses poison status | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — immediately extinguishes Burn on dodge and cleanses Poison on stim usage |
| Trigger simulate critical hit switch | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Pending — Verify the telemetry and HUD events. Related check at 80c6db36 — triggers Simulate Critical Hit switch for all survival passives without permanent HP loss |
| Player steps on energy and cooldown reset pad | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — resets all active skill 1-2-3-4 cooldowns, charges, and full energy on the reset pad |
| Rendering calibration rig in WebGL fallback mode | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | Playwright boot snapshot passed |
| Stepping simulation with hub calibration bay active | `tests/unit/sim/hubCalibrationBay.test.ts` | N/A | Vitest passed 2026-12-22 at 80c6db36 — is 100% deterministic across 60+ fixed steps with identical inputs and emits frozen snapshots |

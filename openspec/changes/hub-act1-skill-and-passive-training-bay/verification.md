# Verification Strategy & Plan

## Overview
This document outlines the verification plan for the **hub-act1-skill-and-passive-training-bay** change, covering unit tests, simulation determinism tests, and WebGPU/WebGL 2 fallback visual validation.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player steps onto thermal coil pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Player steps onto coolant leak pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Player steps onto arc plate pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Dodge extinguishes burn status | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Stim cleanses poison status | `tests/unit/sim/ailmentEffects.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. One stim step zeroes the Poison timer, removes the active flag and emits a cleanse event. Full-health and automatic stims also cure Poison. |
| Trigger simulate critical hit switch | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Player steps on energy and cooldown reset pad | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Rendering calibration rig in WebGL fallback mode | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | Playwright boot snapshot passed |
| Stepping simulation with hub calibration bay active | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | N/A | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |

# Verification Strategy & Plan

## Overview
This document outlines the verification plan for the **hub-act1-skill-and-passive-training-bay** change, covering unit tests, simulation determinism tests, and WebGPU/WebGL 2 fallback visual validation.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player steps onto thermal coil pad | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Player steps onto coolant leak pad | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Player steps onto arc plate pad | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Dodge extinguishes burn status | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Stim cleanses poison status | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Trigger simulate critical hit switch | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Player steps on energy and cooldown reset pad | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |
| Rendering calibration rig in WebGL fallback mode | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | Playwright boot snapshot passed |
| Stepping simulation with hub calibration bay active | Planned check in `tests/unit/sim/provingBay.test.ts` | N/A | `npm test` passing |

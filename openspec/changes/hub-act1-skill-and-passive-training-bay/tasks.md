# Tasks

## 1. Simulation and Hazard Pads

- [x] 1.1 Implement pure simulation logic for Outpost-04 hazard pads (`thermal_coil`, `coolant_leak`, `arc_plate`) in `src/sim/systems/hubCalibrationBay.ts` and verify unit test passes via `npm test`.
- [x] 1.2 Implement dodge-extinguishes-burn and stim-cleanses-poison logic in simulation and verify unit test passes via `npm test`.
- [x] 1.3 Implement survival passive trigger simulator (*Simulate Critical Hit*) and instant energy/cooldown reset pad in simulation and verify unit test passes via `npm test`.

## 2. Rendering and Integration

- [ ] 2.1 Implement read-only WebGPU/TSL pad indicators and calibration bay scene setup in `src/game/scenes/hub.ts` supporting `?forceWebGL=1`.
- [ ] 2.2 Run `npm run verify` and attach verification evidence.

## Workflow follow-up

- Archive the change after review requirements are satisfied.
- Verify the archived result.

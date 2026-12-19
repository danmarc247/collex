# Verification: Sector 01 Polish Shared Simulation Contracts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Attach and reset traits | Planned unit test (`tests/unit/sim/hubStashLoadouts.test.ts`) | `bd-sector1-sim-traits` | `npx vitest run tests/unit/sim/hubStashLoadouts.test.ts` passes |
| Process skill and inventory actions | Planned unit test (`tests/unit/sim/skills.test.ts`) | `bd-sector1-sim-actions` | `npx vitest run tests/unit/sim/skills.test.ts` passes |
| Emit simulation events | Planned unit test (`tests/unit/sim/ailments.test.ts`) | `bd-sector1-sim-events` | `npx vitest run tests/unit/sim/ailments.test.ts` passes |
| Fixed step execution order | Planned unit test (`tests/unit/sim/determinism.test.ts`) | `bd-sector1-sim-step` | `npx vitest run tests/unit/sim/determinism.test.ts` passes |
| Load legacy save data | Planned unit test (`tests/unit/sim/levelPersistence.test.ts`) | `bd-sector1-sim-save` | `npx vitest run tests/unit/sim/levelPersistence.test.ts` passes |
| Simulation purity | Planned static analysis / lint check | `bd-sector1-sim-purity` | Zero imports of `three` or DOM in `src/sim/` |
| Save and apply loadouts | Planned unit test (`tests/unit/sim/hubCalibrationBay.test.ts`) | `bd-sector1-sim-loadout` | `npx vitest run tests/unit/sim/hubCalibrationBay.test.ts` passes |

# Verification: Sector 01 Polish Shared Simulation Contracts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Attach and reset traits | Planned unit test (`tests/unit/sim/hubStashLoadouts.test.ts`) | `bd-sector1-sim-traits` | `npx vitest run tests/unit/sim/hubStashLoadouts.test.ts` passes (suite passed 2026-12-22) |
| Process skill and inventory actions | Planned unit test (`tests/unit/sim/skills.test.ts`) | `bd-sector1-sim-actions` | `npx vitest run tests/unit/sim/skills.test.ts` passes (suite passed 2026-12-22) |
| Emit simulation events | Planned unit test (`tests/unit/sim/ailments.test.ts`) | `bd-sector1-sim-events` | `npx vitest run tests/unit/sim/ailments.test.ts` passes (suite passed 2026-12-22) |
| Fixed step execution order | Planned unit test (`tests/unit/sim/determinism.test.ts`) | `bd-sector1-sim-step` | `npx vitest run tests/unit/sim/determinism.test.ts` passes (suite passed 2026-12-22) |
| Load legacy save data | Planned unit test (`tests/unit/sim/levelPersistence.test.ts`) | `bd-sector1-sim-save` | `npx vitest run tests/unit/sim/levelPersistence.test.ts` passes (suite passed 2026-12-22) |
| Simulation purity | `tests/unit/sim-purity.test.ts` | `bd-sector1-sim-purity` | Vitest passed 2026-12-22 |
| Save and apply loadouts | No live check yet. Former check `hubCalibrationBay.test.ts` preserved in Git at `f4c390ab` | `bd-sector1-sim-loadout` | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |

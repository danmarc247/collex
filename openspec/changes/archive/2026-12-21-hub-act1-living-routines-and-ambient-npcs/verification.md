# Verification: Hub Sector 1 Living Routines and Ambient NPCs

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Triad Waypoint Navigation | Planned unit test (`tests/sim/hub-living-npcs.test.ts`) validating deterministic waypoint progression per seed. | bd-hub-npcs-1 | Passing unit test suite verifying simulation waypoint steps. |
| Triad Proximity Pause and Face | Planned unit test (`tests/sim/hub-living-npcs.test.ts`) verifying state switch and orientation update when K-04 is within 3.5 m. | bd-hub-npcs-2 | Passing unit test verifying 3.5 m proximity pause trigger. |
| Ambient Crew Shift Cycles | Planned unit test (`tests/sim/hub-living-npcs.test.ts`) testing shift-dependent positioning for sump sweeper, runner, and courier. | bd-hub-npcs-3 | Passing unit test verifying ambient roster initialization. |
| Bark Generation and Cooldown | Planned unit test (`tests/sim/hub-barks.test.ts`) verifying tracery grammar dispatch and cooldown enforcement. | bd-hub-npcs-4 | Passing unit test verifying bark cooldown gating. |
| Zero Film-Set Terms at Base Knowledge | Planned unit test (`tests/sim/hub-barks.test.ts`) verifying `kband == 0` hard sci-fi terminology compliance. | bd-hub-npcs-5 | Passing unit test confirming absence of banned terms. |
| Deterministic Simulation Replay | Planned unit test (`tests/sim/hub-living-npcs.test.ts`) confirming identical trajectories across duplicate seed runs. | bd-hub-npcs-6 | Passing simulation replay determinism test. |
| Scene Graph Synchronization | Planned browser test (`tests/browser/hub-npcs-render.test.ts`) verifying `Object3D` placement matches simulation state. | bd-hub-npcs-7 | Playwright browser validation screenshot confirming correct visual sync. |

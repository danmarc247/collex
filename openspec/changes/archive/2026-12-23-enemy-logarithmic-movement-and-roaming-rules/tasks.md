# Tasks: Enemy Logarithmic Movement and Roaming Rules

- [x] 1.1 Implement logarithmic locomotion ramps, turn-arc steering, and tangential wall sliding in `src/sim/ai/enemyLocomotion.ts` with archetype inertia profiles.
- [x] 1.2 Implement archetype profiles (`standin`, `runner`, `enforcer`, `heretic`, `drone`) in locomotion config.
- [x] 2.1 Implement `fixed_post` roaming behavior with 6m leash and scan sweeps in `src/sim/ai/enemyRoaming.ts`.
- [x] 2.2 Implement `small_corridor` waypoint patrol with 6-14m range and endpoint dwell pauses.
- [x] 2.3 Implement `room_pack` territorial spacing and shared squad aggro propagation.
- [x] 2.4 Dropped: whole-map roaming. Nothing in the game called it, and roaming packs would break the guarded route and the pack distances of `enemy-placement`. Code and tests removed.
- [x] 3.1 Covered by `enemy-placement`: 12 m without enemies around the start and none in sight within 20 m (`src/sim/level/placementTuning.ts`). The unused spawn check was removed.
- [x] 3.2 Dropped: rare-spawn policy. Nothing called it and no map set `allowRareSpawns`. The start room gets no packs, and `calmOpening.ts` keeps elites away in the first Zone. Code and tests removed.

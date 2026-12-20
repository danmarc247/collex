# Tasks: Enemy Logarithmic Movement and Roaming Rules

- [ ] 1.1 Implement logarithmic locomotion ramps, turn-arc steering, and tangential wall sliding in `src/sim/ai/enemyLocomotion.ts` with archetype inertia profiles.
- [ ] 1.2 Implement archetype profiles (`standin`, `runner`, `enforcer`, `heretic`, `drone`) in locomotion config.
- [ ] 2.1 Implement `fixed_post` roaming behavior with 6m leash and scan sweeps in `src/sim/ai/enemyRoaming.ts`.
- [ ] 2.2 Implement `small_corridor` waypoint patrol with 6-14m range and endpoint dwell pauses.
- [ ] 2.3 Implement `room_pack` territorial spacing and shared squad aggro propagation.
- [ ] 2.4 Implement `whole_map` sector-wide waypoint navigation avoiding entry crowding.
- [ ] 3.1 Implement entry-zone safe buffer (`>= 10 m`, zero enemies) and soft perimeter cap (`<= 2` scouts).
- [ ] 3.2 Implement deterministic `rareSpawnPolicy` restriction checking for entry zones, hubs, and `allowRareSpawns: false` maps.

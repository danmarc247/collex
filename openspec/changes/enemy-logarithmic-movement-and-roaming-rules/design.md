# Design: Enemy Logarithmic Movement and Roaming Rules

## Architecture & Modules
- `src/sim/ai/enemyLocomotion.ts`: Handles logarithmic acceleration/deceleration, smooth turn arcs, wall sliding, corner gliding, and archetype inertia (`standin`, `runner`, `enforcer`, `heretic`, `drone`). Guided by `src/sim/systems/heroLocomotion.ts`.
- `src/sim/ai/enemyRoaming.ts`: Implements the four roaming rules (`fixed_post`, `small_corridor`, `room_pack`, `whole_map`) with waypoint navigation, scan sweeps, short-leash chase, and pack aggro propagation.
- Spawn validation & density rules: Enforces the `>= 10 m` player entry safe buffer with `0` enemies, `<= 2` common scouts perimeter cap, and strict `rareSpawnPolicy` restrictions on forbidden maps/zones.

## Data Structures & State
- Archetype profiles defining mass, friction, max speed, and logarithmic ramp curves.
- Roaming state machines per enemy entity containing current behavior state, waypoint indices, leash timers, and aggro links.
- Zone spawn metadata recording entry coordinates and `allowRareSpawns` flags.

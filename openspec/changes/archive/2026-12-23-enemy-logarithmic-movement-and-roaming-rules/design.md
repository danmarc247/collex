# Design: Enemy Logarithmic Movement and Roaming Rules

## Architecture & Modules
- `src/sim/ai/enemyLocomotion.ts`: Handles logarithmic acceleration/deceleration, smooth turn arcs, wall sliding, corner gliding, and archetype inertia (`standin`, `runner`, `enforcer`, `heretic`, `drone`). Guided by `src/sim/systems/heroLocomotion.ts`.
- `src/sim/ai/enemyRoaming.ts`: Implements the three roaming rules (`fixed_post`, `small_corridor`, `room_pack`) with waypoint navigation, scan sweeps, short-leash chase, and pack aggro propagation.
- Where enemies may stand is decided by `src/sim/level/placement.ts` (`enemy-placement`), not here.

## Data Structures & State
- Archetype profiles defining mass, friction, max speed, and logarithmic ramp curves.
- Roaming state machines per enemy entity containing current behavior state, waypoint indices, leash timers, and aggro links.

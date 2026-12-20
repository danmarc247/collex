# Proposal: Enemy Logarithmic Movement and Roaming Rules

## Problem Statement
Enemy movement currently lacks natural weight and psychological pacing, resulting in linear speeds and abrupt stops. Furthermore, roaming behaviors lack tactical variety (ranging from static post-guards to sector-wide patrols), and spawn placement frequently overwhelms the player upon entering a new zone or map.

## Proposed Solution
Introduce logarithmic, asymmetric acceleration/deceleration ramps, smooth turn-arc steering, tangential hex-wall sliding & corner gliding, and archetype-specific inertia weights in `src/sim/ai/enemyLocomotion.ts`. Implement four distinct roaming rules (`fixed_post`, `small_corridor`, `room_pack`, `whole_map`) in `src/sim/ai/enemyRoaming.ts`. Enforce strict entry-zone density caps (`>= 10 m` safe buffer, `<= 2` common scouts) and rare-spawn restrictions (`rareSpawnPolicy: never` in entry zones, hubs, and forbidden maps) to ensure balanced, deliberate tactical encounters.

## Capabilities & Impact
- Natural enemy locomotion matching hero locomotion standards.
- Four distinct, configurable AI roaming behaviors.
- Safe entry zones and predictable rare-elite spawn distribution.

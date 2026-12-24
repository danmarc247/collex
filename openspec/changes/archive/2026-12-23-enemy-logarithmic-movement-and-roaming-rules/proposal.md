# Proposal: Enemy Logarithmic Movement and Roaming Rules

## Problem Statement
Enemy movement currently lacks natural weight and psychological pacing, resulting in linear speeds and abrupt stops. Furthermore, roaming behaviors lack tactical variety (ranging from static post-guards to sector-wide patrols), and spawn placement frequently overwhelms the player upon entering a new zone or map.

## Proposed Solution
Introduce logarithmic, asymmetric acceleration/deceleration ramps, smooth turn-arc steering, tangential hex-wall sliding & corner gliding, and archetype-specific inertia weights in `src/sim/ai/enemyLocomotion.ts`. Implement three roaming rules (`fixed_post`, `small_corridor`, `room_pack`) in `src/sim/ai/enemyRoaming.ts`. Entry safety and the places of elites belong to `enemy-placement`, which replaced the spawn check of this change.

## Capabilities & Impact
- Natural enemy locomotion matching hero locomotion standards.
- Three distinct AI roaming behaviors.

# Design: Vanguard Breacher

## Architecture & Systems

- **Simulation (`src/sim/`)**:
  - Add `VanguardBreacher` trait to K-04 entity representing heavy ballistic plating, armor rating, stagger threshold, and cooldown timers for `shockwaveSlam`.
  - Add `vanguardBreacherSystem` handling energy regeneration, ground-slam activation, radial knockdown/stagger calculation, and armor mitigation scaling.
- **Engine / Renderer (`src/engine/` & `src/game/`)**:
  - Extend hero rig assembly in `src/game/view/actors/heroMesh.ts` to attach heavy shoulder pads and visor trim when Vanguard class is active.
  - Add ground shockwave ring particle / TSL ripple effect on slam activation.
- **HUD (`src/game/view/hud/`)**:
  - Display class icon, armor rating bar, and shockwave slam cooldown indicator.

## Skills Applied

- `game-systems`: ECS traits, fixed-step simulation loop, deterministic cooldowns.
- `threejs-webgpu-tsl`: TSL materials for shoulder plating and shockwave visual effects.
- `spec-workflow`, `verify-game`: OpenSpec compliance and verification.

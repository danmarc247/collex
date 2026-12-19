# Design: weapon-rail-rifle-precision

## Architecture & Systems
- **`src/sim/weapons/railRifle.ts`**: Defines Rail-Rifle stats, Tiers 1–6 configurations, energy costs, piercing logic, and `stillCritPct` ramp logic.
- **`src/sim/systems/weaponSystem.ts`**: Updated to handle rail projectile raycasts, enemy telegraph interruption, and Tier 4–6 unique variant triggers.
- **`src/engine/rendering/railTracerRenderer.ts`**: TSL-based visual renderer for high-velocity rail tracers and singularity hit sparks.
- **`src/game/hud/railRifleHud.ts`**: HUD store and UI indicators for `stillCritPct` accumulation and energy charge.

## Skills Applied
- `game-systems`: ECS traits, deterministic fixed-step simulation, raycasting.
- `threejs-webgpu-tsl`: TSL materials, particle/tracer render sync.
- `spec-workflow`: OpenSpec change pipeline.

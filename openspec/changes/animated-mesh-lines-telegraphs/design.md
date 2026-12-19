# Design: Animated Mesh Lines & Boss Telegraph FX

## Architecture & Skills
- **Skills**: `threejs-webgpu-tsl`, `performance-budgets`, `verification-before-completion`.
- **Modules**: 
  - `src/game/view/fx/meshLines.ts`: Object pooling, `Line2`, `LineGeometry`, `Line2NodeMaterial` utilizing TSL for animation/dash/glow effects without raw GLSL.
  - `src/game/view/fx/bossTelegraphs.ts`: Higher-order shapes (sweeping cleave arcs, concentric halo charge rings, piercing lock-on lances, jagged ground fissure filaments).

## Compliance with AGENTS.md
- Rule 1: Renderer code imports only from `three/webgpu`, `three/tsl` and `three/addons/*`. No `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, or raw GLSL.
- Zero per-frame allocations via object pooling.

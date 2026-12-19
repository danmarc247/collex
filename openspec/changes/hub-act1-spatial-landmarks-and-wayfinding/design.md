# Design: Outpost-04 Spatial Landmarks & Wayfinding

## Architecture & Renderer Integration
- Files affected: `src/game/view/level/`
- Renderers: WebGPU (`three/webgpu`, `three/tsl`) with automatic `?forceWebGL=1` parity.
- Draw Call / Triangle Budgets: Strictly maintained via instanced geometry and batched conduit meshes.

## Components
1. **Conduit Wayfinding Strips & Zone Markers**: TSL emissive materials with color coding (Merchant: sodium amber `#ffb000`, Gaffer: neon magenta `#ff00ff`, Supervisor: ultraviolet `#8a2be2`, Proving Bay: arterial crimson `#dc143c`, Warp Gate: industrial cyan `#00ffff`). Radiating geometry from central rotunda `@`.
2. **Station Silhouettes & Lightboxes**: Watertight black ceilings over walls/voids, instanced overhead lightboxes with unique silhouettes.
3. **Sector 01 Tactical Hologram Diorama**: Lightweight TSL wireframe and scanline node shader displaying 5 wings and boss threat status sourced read-only from ECS snapshot.
4. **Atmospheric Micro-Details**: Particle/plane-based wet skylight rain streaks, steam vents, and TSL-driven flickering fluorescent tubes (`flicker.ts`).

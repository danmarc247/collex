# Design: Ballistics & Calibration Proving Bay

## Architecture & Systems
- **Simulation**: Pure-sim `src/sim/systems/provingBay.ts` managing target configurations (`single_standin`, `three_pack_cluster`, `armored_elite`), HP auto-reset after 3s idle, energy restore on exit, and telemetry tracking (rolling 5s DPS, peak crit, total hits, ailment procs).
- **Engine / Renderer**: WebGPU/TSL (`three/webgpu` + `three/tsl`, `?forceWebGL=1` safe) industrial armored dummy silhouettes with hit-flash materials and telegraph ring decals.
- **HUD & Interactivity**: In-world `WorldTextLayer` damage numbers paired with a compact HUD telemetry card in `src/game/hud/ProvingReadout.ts`.

## Applied Skills
- `threejs-webgpu-tsl` for WebGPU-compatible dummy materials and hit flash TSL nodes.
- `game-systems` for deterministic ECS simulation steps.
- `ui-input-accessibility` for console interaction prompt and telemetry HUD card.

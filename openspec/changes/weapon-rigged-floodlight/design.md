# Design: Rigged Floodlight Weapon Family

## Skills and Architecture
- Uses skills: `threejs-webgpu-tsl`, `game-systems`, `verify-game`.
- Changes under `src/sim`: weapon stats, proptool behaviors, strobe cone calculations.
- Changes under `src/engine` and `src/game`: TSL light beam materials, renderer integration.
- Deterministic simulation rules per AGENTS.md.

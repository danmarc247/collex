## Context

Rules: `AGENTS.md`. Brief: `GAME.md`. Source: `docs/design-bible.md`. Skills used: `game-systems`, `level-generation`, `threejs-webgpu-tsl`, `look-and-lighting`, `game-feel`, `game-audio`, `ui-input-accessibility`, `assets-sourcing`, `assets-pipeline`, `test-strategy`, `verify-game`.

## Goals / Non-Goals

**Goals:** a loop that can be played for half an hour: hub, shop, two sectors, endless floors, loot, death, repeat. Deterministic simulation. Budgets of `GAME.md` held on the mid tier.

**Non-Goals:** the story acts after the first, the finale, music, balance beyond "not broken".

## Decisions

- **Contracts first.** Shared types live in `src/sim/actions.ts`, `events.ts`, `traits.ts`, `sim.ts`, `level/schema.ts`, `items/types.ts`, `src/engine/audio/api.ts`, `src/game/hud/state.ts`. Modules are built against them in parallel.
- **Grid world, no physics engine.** Levels are 1 m cell grids. Bodies are circles against walls and solid props. Enemies follow one flow field toward the player plus separation. Rapier and recast stay out: nothing here needs them, and both are heavy downloads.
- **The simulation owns scene changes.** A `travel` command makes `step()` build the next level and respawn entities; views rebuild on the `level` event.
- **Events out, never in.** `step()` fills `sim.events`; rendering, audio and HUD feedback read them. Nothing reads them back.
- **Paint is state and picture.** A byte grid in the world (slows or speeds movement); the picture is a texture the floor material samples by world position.
- **Characters share one rig.** One animation file per rig family, mesh files without clips, to stay inside the download budget. Fantasy source models are re-materialed in TSL: dark cloth and plating, neon trim. The fiction helps: everyone is a provisioned actor in costume.
- **Masses without draw calls.** Drones are one instanced mesh. Skinned enemies awake at once are capped by the generator's pack sizes.
- **Lights.** One shadow-casting floodlight follows the player. A fixed pool of point lights is assigned each frame to the nearest level lights; flicker is a pure function of light index and tick, shared with audio.
- **Audio is synthesized.** No sample source is open to agents, so ambience is built from noise, oscillators and filters in Tone.js, effects from zzfx, all on one context with one limiter.
- **HUD** is HTML over the canvas, fed by a zustand store once per frame, sending intents back.

## Risks / Trade-offs

- Software rendering in the cloud is slow → e2e scenes stay small, 640 x 360.
- Art direction is an assumed field → surfaces and characters can be swapped without touching the simulation.
- Synthesized ambience can sound thin → many layers, shared reverb and delay, owner judges by ear.
- WebGPU path unverified in the cloud → owner checks on a real GPU.

## Migration Plan

None: nothing shipped before.

## Open Questions

The assumed fields of `GAME.md` (bead `collex-u3d.2`).

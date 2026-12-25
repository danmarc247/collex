# Proposal: Intensive Performance, First-Zone Loading, Stress Benchmark Room, Exploit Hardening & Hand-Crafted Polish

## Why
The owner requested a comprehensive `/goal` pass with zero loss of visual fidelity:
1. Eliminate all gameplay, economy, and save exploits and disable all CLI/runtime telemetry.
2. Add brief, randomized place-entry glitch bursts (170–310 ms) on top of the orbital arrival overlay.
3. Optimize simulation, 3D WebGPU/TSL rendering, HUD/DOM paint, audio, and first-zone loading (including idle preloading on the Title screen for Zone 0 and Outpost-04) so active combat stays at 60 FPS even with dozens of enemies.
4. Fix all runtime Three.js r188 and lifecycle architecture bugs (GPU/GLTF leaks, use-after-free, runtime light-toggle shader recompiles, async disposal races).
5. Add a Debug Stress Benchmark Room that progressively ramps enemy waves and tracks the peak 60 FPS enemy ceiling.
6. Purge writing slop across all dialogue and implement the 5 anti-template craft improvements (uneven outpost naming/hierarchy, varied item flavor cadence, distinct per-hub fixture silhouettes & lived-in clutter, tactile HUD typographic contrast + white-mode header legibility, and per-sector asymmetric station signage).

## What Changes
- **Security & Telemetry**: Disable OpenSpec CLI telemetry/update checks and add static no-telemetry guard tests; close 12 verified combat, progression, economy, and save exploits with TDD tests.
- **Arrival Glitch Bursts**: Add a 10-effect composable brief arrival glitch deck (`src/game/overlays/entryGlitchBurst.ts`) layered inside `orbitalTransitionOverlay.ts`.
- **Intensive Performance & Architecture**: Multi-wave zero-fidelity-loss optimization across `src/sim/`, `src/engine/`, and `src/game/` (wall ceiling split, TSL noise dedup, shader `If` branching, crowd rig pruning, zero-alloc `observations.ts`, memoized `loadRoster`, GPU-composited bar fills, fast `fillField` & `LevelSchema`, Title-screen idle preloading for Zone 0 and Outpost-04, GLTF/skeleton/weapon-cache lifecycle fixes).
- **Debug Stress Benchmark Room**: Add a lazy-loaded `STRESS BENCH` tab + live pressure overlay in `src/game/hud/debug/` that progressively launches waves of enemies and tracks live FPS, P95 frame ms, sim ms, draw calls, triangles, and peak 60 FPS enemy count.
- **Dialogue & Hand-Crafted Art Direction**: Differentiate all operator voices and purge LLM crutches in `story/*.ink` and TS tables; fix dialogue typing/voice bugs; apply the 5 anti-template craft upgrades across hubs, HUD, and item flavors.

## Out of Scope
- New packages or third-party asset downloads (zero new dependencies).
- Lowering visual fidelity, disabling shadows/bloom/rain, or altering deterministic per-seed simulation rules.
- Multiplayer, desktop builds, offline shells, or hosting URL choices (`collex-u3d.2`, `collex-u3d.14`).

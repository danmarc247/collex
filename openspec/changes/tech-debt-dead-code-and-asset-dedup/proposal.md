# Proposal: Dead Code Removal, Test-Only Island Triage & Binary Asset Deduplication

## Why

An architectural & asset audit found concrete bloat that increases maintenance overhead and download size:
1. **7 completely dead TypeScript files** (0 importers in `src/` AND 0 in `tests/`): `src/engine/fx/{dither,lineOfSight,ripples}.ts`, `src/game/hud/character/characterScreen.ts`, `src/game/view/level/air/{gobos,halos,haze}.ts`.
2. **7 exact SHA-256 binary-duplicate asset groups** in `public/assets/` wasting **2.09 MB** (`ph_b6_pipe_wrench.glb` == `ph_b7_pipe_wrench.glb`, `ph_b5_modular_electricity_poles.glb` == `ph_b8_*`, `ph_b6_metal_jerrycan.glb` == `ph_b7_*`, `ph_b5_old_military_compressor.glb` == `ph_b8_*`, `ph_antiskid_*.webp` == `ph_b8_anti_skid_tiles_*.webp`), plus oversized `public/assets/characters/anim_medium.glb` (`1.25 MB`).
3. **Unwired runtime islands** (e.g. `src/sim/enemies/sector3Roster.ts` not wired into `sector3Adapter.ts`, and `src/sim/systems/endlessStacks.ts` which is out of Campaign-only scope).

## What Changes

1. Remove the 7 dead TypeScript files safely and verify `typecheck`, `biome`, `depcruise`, and `vitest`.
2. Deduplicate the 7 identical asset groups in `public/assets/` by pointing manifest/tileset references to one canonical copy and removing the duplicate binaries (saving 2.09 MB), plus optimize `anim_medium.glb` with `gltf-transform` (`< 750 KB`).
3. Wire `src/sim/enemies/sector3Roster.ts` into `src/sim/content/adapters/sector3Adapter.ts` (matching `sector2Adapter.ts`) and prune/document out-of-scope test-only islands (`endlessStacks.ts`).

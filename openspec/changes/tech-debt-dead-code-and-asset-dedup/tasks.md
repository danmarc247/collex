# Tasks: Dead Code Removal, Test-Only Island Triage & Binary Asset Deduplication

- [x] 1.1 Delete the 7 confirmed dead files (`src/engine/fx/{dither,lineOfSight,ripples}.ts`, `src/game/hud/character/characterScreen.ts`, `src/game/view/level/air/{gobos,halos,haze}.ts`) and verify build/tests
- [x] 1.2 Deduplicate all 7 binary-identical asset groups in `public/assets/` (update manifest/tileset aliases, delete redundant copies, verify `tilesetProps.test.ts`)
- [x] 1.3 Optimize `public/assets/characters/anim_medium.glb` (`1.25 MB` -> `1.04 MiB` / `1,085,656 B` via `gltf-transform resample --tolerance 0.005` + `optimize --compress meshopt`, preserving all 51 clips) and verify `tests/browser/actors.browser.test.ts` (depends: 1.2)
- [x] 1.4 Wire `src/sim/enemies/sector3Roster.ts` into `src/sim/content/adapters/sector3Adapter.ts` and verify `npm run typecheck`, `npm run architecture:check`, and `vitest`

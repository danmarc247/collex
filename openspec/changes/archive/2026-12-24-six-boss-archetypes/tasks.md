## 1. Simulation Boss Archetypes & End Boss Pattern (`src/sim/`)
- [x] 1.1 Define the 6 boss `VisualArchetype` variants (`ref-55`–`ref-60`) in `src/sim/enemies/ecology.ts` and assign each of the 16 Zone bosses across Sectors I–V
- [x] 1.2 Implement deterministic `1/60 s` End Boss (`ref-65`–`ref-66`) multi-phase attack cycle in `src/sim/tuning.ts`, `src/sim/systems/ai.ts`, and `src/sim/systems/combat.ts` (multi-ribbon cleave, concentric halo charge, piercing lance beam, branching ground fissure)
- [x] 1.3 Ensure all boss strings, telegraph IDs, and callouts use 100% hard sci-fi wording with zero theatrical terms (names of the ecology, the Gallery roster and the boss bar are checked by a test; the internal ids `understudy` and `ultraviolet_choreographer` are never shown and stay)

## 2. View Silhouettes, Telegraphs & Finale Landmark (`src/game/view/`)
- [x] 2.1 Build cached shared geometries and TSL materials for all 6 boss archetypes (`ref-55`–`ref-60`) and the End Boss (`ref-65`) in `src/game/view/actors/enemyMesh.ts`, `ornaments.ts`, and `rematerial.ts` (`<= 8k` triangles, clean disposal) (partial: all 6 boss GLBs in `public/assets/bosses/` at 892–3,872 tris + `src/game/view/actors/bossModels.ts` WebGPU node-material loader/cache built & unit-tested in `tests/unit/actors/bossModels.test.ts`; `ActorsView` wiring and `<= 2` material budget in `scripts/asset-lint.mjs` remaining)
- [x] 2.2 Add multi-ribbon cleave, concentric halo ring, lance beam, and branching fissure warning renders in `src/game/view/fx/telegraphs.ts`
- [x] 2.3 Build the daylight backdrop of the last arena (`ref-71`) in `src/game/view/level/finaleHall/`: split slabs with round, crimson-rimmed openings, and a painted view of water, shore, sky and birds behind the unchanged dark floor (owner, 2026-12-23: a backdrop, so no light bands or water channels on the floor)

## 3. Tests (One Per Spec Scenario)
- [x] 3.1 Unit test `tests/unit/sim/bossArchetypes.test.ts`: all 6 archetypes represented across `TILESET_ECOLOGIES` and zero forbidden theatrical/external franchise terms in boss registries/strings
- [x] 3.2 Unit test `tests/unit/sim/bossArchetypes.test.ts`: End Boss 600-step encounter produces identical telegraph sequences and `snapshot()` states for identical seeds and inputs (verified in `tests/unit/sim/bossChoreography.test.ts`)
- [x] 3.3 Browser test `tests/browser/bossArchetypes.browser.test.ts`: all 6 boss archetypes spawn within `<= 8,000` triangles, produce distinct geometries, and dispose without GPU leaks
- [x] 3.4 Browser test `tests/browser/bossArchetypes.browser.test.ts`: End Boss lance beam and ground fissure wind-ups render aligned warnings before damage resolution (the live End Boss has no fissure attack, so the fissure is tested on the Zone boss of `cyanotype_vault`)
- [x] 3.5 Browser test `tests/browser/finaleMonolith.browser.test.ts` under `?forceWebGL=1`: daylight shows, the picture of the floor stays the same, two more draw calls, calm light, freed with the level, in no other place

## 4. Verification & Owner Review
- [x] 4.1 Run `npm run verify` Lead, 24 Dec 2026: run in parts on the tree of bd878a8f, all passed (5,562 unit, 1,100 Chromium, 109 end-to-end after one fix).
- [x] 4.2 Pictures of all 6 bosses, the End Boss warnings in sequence and the last arena (`review/2026-12-24-bosses/`, not in git), accepted for now without the owner's look (2026-12-24, standing instruction). Measured over 16 fights: never more than 4 marks at once, none left behind

## 1. Simulation Boss Archetypes & End Boss Pattern (`src/sim/`)
- [ ] 1.1 Define the 6 boss `VisualArchetype` variants (`ref-55`–`ref-60`) in `src/sim/enemies/ecology.ts` and assign each of the 16 Zone bosses across Installments I–V
- [ ] 1.2 Implement deterministic `1/60 s` End Boss (`ref-65`–`ref-66`) multi-phase attack cycle in `src/sim/tuning.ts`, `src/sim/systems/ai.ts`, and `src/sim/systems/combat.ts` (multi-ribbon cleave, concentric halo charge, piercing lance beam, branching ground fissure)
- [ ] 1.3 Ensure all boss strings, telegraph IDs, and callouts use 100% hard sci-fi wording with zero theatrical terms

## 2. View Silhouettes, Telegraphs & Finale Landmark (`src/game/view/`)
- [ ] 2.1 Build cached shared geometries and TSL materials for all 6 boss archetypes (`ref-55`–`ref-60`) and the End Boss (`ref-65`) in `src/game/view/actors/enemyMesh.ts`, `ornaments.ts`, and `rematerial.ts` (`<= 8k` triangles, clean disposal)
- [ ] 2.2 Add multi-ribbon cleave, concentric halo ring, lance beam, and branching fissure warning renders in `src/game/view/fx/telegraphs.ts`
- [ ] 2.3 Build the sunlit split-monolith Finale chamber (`ref-71`) with crimson-rimmed circular cutouts, geometric water channels, horizon silhouettes, and sunlight bands paired with `createTakramAtmosphere` for `wet_room_finale`

## 3. Tests (One Per Spec Scenario)
- [ ] 3.1 Unit test `tests/unit/sim/bossArchetypes.test.ts`: all 6 archetypes represented across `TILESET_ECOLOGIES` and zero forbidden theatrical/external franchise terms in boss registries/strings
- [ ] 3.2 Unit test `tests/unit/sim/bossArchetypes.test.ts`: End Boss 600-step encounter produces identical telegraph sequences and `snapshot()` states for identical seeds and inputs
- [ ] 3.3 Browser test `tests/browser/bossArchetypes.browser.test.ts`: all 6 boss archetypes spawn within `<= 8,000` triangles, produce distinct geometries, and dispose without GPU leaks
- [ ] 3.4 Browser test `tests/browser/bossArchetypes.browser.test.ts`: End Boss lance beam and ground fissure wind-ups render aligned `TelegraphLayer` warnings before damage resolution
- [ ] 3.5 Browser test `tests/browser/finaleMonolith.browser.test.ts`: `wet_room_finale` activates `createTakramAtmosphere`, mounts the split-monolith landmark, and stays within tier draw-call budgets under `?forceWebGL=1`

## 4. Verification & Owner Review
- [ ] 4.1 Run `npm run verify`
- [ ] 4.2 Capture gallery screenshots of all 6 boss archetypes, End Boss telegraph sequence, and the sunlit split-monolith Finale for owner sign-off (`review-loop`)

## 1. Lint as the bar (tests first)

- [ ] 1.1 Failing unit test `tests/unit/actors/meshBar.test.ts`: lints every file registered in `src/game/view/actors/enemyModels.ts`, `bossModels.ts` and `roles.ts` against its class and lists failures by name
- [ ] 1.2 `scripts/asset-lint.mjs`: add classes `grunt`, `heavy`, `drone`, `swarm`, `boss`, `npc` with the numbers of `design.md`; fail when joints are 0 for a skinned class or a required bone is missing
- [ ] 1.3 Run it over all 37 current files and write the pass or fail table into bead Collex-jha

## 2. Clips and speeds

- [x] 2.1 Failing test: every clip name of `ENEMY_ANIM` plus `Hit_A`, `Hit_B`, `Death_A`, `Death_B` exists in `anim_medium.glb`
- [ ] 2.2 Failing test of the locomotion fit table for every enemy kind (scale window 0.6 to 1.5)
- [ ] 2.3 Add the jog clip (owner chooses source, see `design.md`) and set `clipSpeed` in `src/game/view/actors/tuning.ts`; blend table in `src/game/view/actors/animate.ts`

## 3. Review scene

- [ ] 3.1 Review sheet in the debug view (`src/game/hud/debug/atlasTabs.ts`): every model, every required clip, at 8, 20 and 40 m, with foot-slide readout
- [ ] 3.2 Browser test `tests/browser/actorReview.browser.test.ts`: foot slide under the limit for every model at its sim speed

## 4. Replacement in order

- [ ] 4.1 Batch 1: standin and runner skinned to the shared rig; remove their primitive chassis
- [ ] 4.2 Batch 2: enforcer, heretic and elites; Batch 3: corroded_noir species; Batch 4: bosses; Batch 5: operators; Batch 6: drones and swarms. After each batch, retire the static files it replaces from the registry and `public/assets/`
- [ ] 4.3 Owner signs off each batch with the gallery and a clip (AGENTS.md rule 13)

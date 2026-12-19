## 1. Game loop
- [x] 1.1 Tests cover every scenario in specs/game-loop/spec.md
- [x] 1.2 Confirm the frame clamp (0.1 s, at most 6 steps) or change it in code and spec together

## 2. Player movement
- [x] 2.1 Tests cover every scenario in specs/player-movement/spec.md
- [x] 2.2 Check the per-step dodge table against `src/sim/tuning.ts`

## 3. Weapons
- [x] 3.1 Tests cover every scenario in specs/weapons/spec.md (`tests/unit/rulebook/weapons.test.ts`: 63 scenarios, 2 expected failures; mismatches in bead `Collex-nob`)
- [ ] 3.2 Decide weapon swap during an attack and write the rule
- [ ] 3.3 Decide the Prop-Tool unique mechanics and the Second Take effect

## 4. Damage model
- [x] 4.1 Tests cover every scenario in specs/damage-model/spec.md, including worked examples A to K (`tests/unit/rulebook/damage-model.test.ts`: 64 scenarios, 1 expected failure left (health rises with retention, owner decision); 20 Dec 2026: other mismatches settled, code wins; mismatches in bead `Collex-nob`)
- [x] 4.2 Gate conditional affixes in `src/sim/items/stats.ts`; scenarios for them fail until then (done: `refreshStats` precomputes one sheet per condition in `sim.p.cond`; applied in `damageEnemy`, `hurtPlayer` and the after-dodge window)

## 5. Enemies
- [x] 5.1 Tests cover every scenario in specs/enemies/spec.md (`tests/unit/rulebook/enemies.test.ts`: 62 scenarios, 1 expected failure left (player body blocks, code bug Collex-d2l); 20 Dec 2026: names and numbers settled by the owner rule "where the code was changed on purpose, the code wins and the spec follows"; mismatches in bead `Collex-nob`)
- [ ] 5.2 Confirm whether the foundry boss is an elite

## 6. Loot tiers
- [x] 6.1 Tests cover every scenario in specs/loot-tiers/spec.md (`tests/unit/rulebook/loot-tiers.test.ts`: 61 scenarios, 0 expected failures (20 Dec 2026: starter weapon name Rebar Pole-Cannon and paradox_move 18 to 32 follow the code); mismatches in bead `Collex-nob`)
- [ ] 6.2 Add a boss flag to `rollDrops` or drop `TIER_BOSS_MULT`

## 7. Economy and stations
- [x] 7.1 Tests cover every scenario in specs/economy-stations/spec.md (`tests/unit/rulebook/economy-stations.test.ts`: 58 scenarios, 0 expected failures, 1 todo (20 Dec 2026: scrap yields TIER_SCRAP 2, 4, 8, 15, 28, 50 with 0.75 per level and tier 6 at 0.015 per Friction follow the code); mismatches in bead `Collex-nob`)
- [ ] 7.2 Decide on Strip Paint and Re-Socket stations

## 8. Rating
- [x] 8.1 Tests cover every scenario in specs/rating/spec.md (`tests/unit/rulebook/rating.test.ts`: 47 scenarios, 0 expected failures, 10 todo in the game layer (20 Dec 2026: decay labels, stage marks and ENTROPY follow `src/game/hud/strings.ts`; tasks 8.2 and 8.3 still need the owner); mismatches in bead `Collex-nob`)
- [ ] 8.2 Fill in the Friction decay rule, interface decay mapping and Compliance presentation bands
- [ ] 8.3 Add the extra Friction sources or remove them from the bible

## 9. Progression
- [x] 9.1 Tests cover every scenario in specs/progression/spec.md (`tests/unit/rulebook/progression.test.ts`: 54 scenarios, 0 expected failures, 4 todo (20 Dec 2026: sector sizes, 600 spawn cap, 420 light cap, camera posts, elite room guards, staging plywood and SAVE_VERSION 2 follow the code and `growing-sectors`; 9.2 still needs the owner); mismatches in bead `Collex-nob`)
- [ ] 9.2 Decide save timing and the `fellFor` trigger

## 10. Camera and controls
- [x] 10.1 Tests cover every scenario in specs/camera-controls/spec.md (`tests/unit/rulebook/camera-controls.test.ts`: 42 scenarios, 1 expected failure, 4 todo; mismatches in bead `Collex-nob`)
- [ ] 10.2 Fill in shake amounts, hit-stop, orbit-drag sensitivity and the pitch binding
- [x] 10.3 Decide the 46 degree field of view against `GAME.md` (code wins: 46 degrees and 0.08 s smoothing are deliberate; `GAME.md` ranges widened to 44 to 60 degrees and 0.08 to 0.2 s, 20 Dec 2026)

## 11. Wrap-up
- [x] 11.1 Run `npx openspec validate gameplay-rulebook`
- [ ] 11.2 Resolve each open number in design.md or move it to a bead

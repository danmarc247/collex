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
- [x] 4.1 Tests cover every scenario in specs/damage-model/spec.md, including worked examples A to K (`tests/unit/rulebook/damage-model.test.ts`: 64 scenarios, 6 expected failures; mismatches in bead `Collex-nob`)
- [ ] 4.2 Gate conditional affixes in `src/sim/items/stats.ts`; scenarios for them fail until then

## 5. Enemies
- [ ] 5.1 Tests cover every scenario in specs/enemies/spec.md
- [ ] 5.2 Confirm whether the foundry boss is an elite

## 6. Loot tiers
- [x] 6.1 Tests cover every scenario in specs/loot-tiers/spec.md (`tests/unit/rulebook/loot-tiers.test.ts`: 61 scenarios, 2 expected failures; mismatches in bead `Collex-nob`)
- [ ] 6.2 Add a boss flag to `rollDrops` or drop `TIER_BOSS_MULT`

## 7. Economy and stations
- [ ] 7.1 Tests cover every scenario in specs/economy-stations/spec.md
- [ ] 7.2 Decide on Strip Paint and Re-Socket stations

## 8. Rating
- [x] 8.1 Tests cover every scenario in specs/rating/spec.md (`tests/unit/rulebook/rating.test.ts`: 47 scenarios, 12 expected failures, 10 todo in the game layer; mismatches in bead `Collex-nob`)
- [ ] 8.2 Fill in the Friction decay rule, interface decay mapping and Compliance presentation bands
- [ ] 8.3 Add the extra Friction sources or remove them from the bible

## 9. Progression
- [ ] 9.1 Tests cover every scenario in specs/progression/spec.md
- [ ] 9.2 Decide save timing and the `fellFor` trigger

## 10. Camera and controls
- [ ] 10.1 Tests cover every scenario in specs/camera-controls/spec.md
- [ ] 10.2 Fill in shake amounts, hit-stop, orbit-drag sensitivity and the pitch binding
- [ ] 10.3 Decide the 46 degree field of view against `GAME.md`

## 11. Wrap-up
- [x] 11.1 Run `npx openspec validate gameplay-rulebook`
- [ ] 11.2 Resolve each open number in design.md or move it to a bead

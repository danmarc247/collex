## 1. Game loop
- [ ] 1.1 Tests cover every scenario in specs/game-loop/spec.md
- [ ] 1.2 Confirm the frame clamp (0.1 s, at most 6 steps) or change it in code and spec together

## 2. Player movement
- [ ] 2.1 Tests cover every scenario in specs/player-movement/spec.md
- [ ] 2.2 Check the per-step dodge table against `src/sim/tuning.ts`

## 3. Weapons
- [ ] 3.1 Tests cover every scenario in specs/weapons/spec.md
- [ ] 3.2 Decide weapon swap during an attack and write the rule
- [ ] 3.3 Decide the Prop-Tool unique mechanics and the Second Take effect

## 4. Damage model
- [ ] 4.1 Tests cover every scenario in specs/damage-model/spec.md, including worked examples A to K
- [ ] 4.2 Gate conditional affixes in `src/sim/items/stats.ts`; scenarios for them fail until then

## 5. Enemies
- [ ] 5.1 Tests cover every scenario in specs/enemies/spec.md
- [ ] 5.2 Confirm whether the foundry boss is an elite

## 6. Loot tiers
- [ ] 6.1 Tests cover every scenario in specs/loot-tiers/spec.md
- [ ] 6.2 Add a boss flag to `rollDrops` or drop `TIER_BOSS_MULT`

## 7. Economy and stations
- [ ] 7.1 Tests cover every scenario in specs/economy-stations/spec.md
- [ ] 7.2 Decide on Strip Paint and Re-Socket stations

## 8. Rating
- [ ] 8.1 Tests cover every scenario in specs/rating/spec.md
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
- [ ] 11.1 Run `npx openspec validate gameplay-rulebook`
- [ ] 11.2 Resolve each open number in design.md or move it to a bead

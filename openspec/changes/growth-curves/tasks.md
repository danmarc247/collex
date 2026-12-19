## 1. Curves
- [x] 1.1 `src/sim/curves.ts`: linear, geometric, polynomial, stepped, softCapped, rounded, geometricSum, linearSum, levelsAffordable, geometricLevelsAffordable, linearLevelsAffordable
- [x] 1.2 Constants in tuning: `XP`, `LEVEL_DAMAGE_GROWTH`, `CALIBRATE_PER_LEVEL`, `REDACTION_PRICE_STEP`, `TIER1_LEVEL_FLOOR`, `REDACTION_PER_STEP`

## 2. Call sites (no result changes)
- [x] 2.1 `rating.ts`: `xpForLevel`, new `killXp`, `maxHpFor`
- [x] 2.2 `items/`: `levelScale`, calibration and value multipliers, tier 1 decay, tier 6 weight, tape and Redaction drops
- [x] 2.3 `economy/`: scrap, calibrate, reroll, stim, gamble and Redaction prices

## 3. Tests
- [x] 3.1 `tests/unit/sim/curves.test.ts`: totality, fast-check properties, old-versus-new equality over the full ranges

## 4. Follow-ups (files owned by other work in progress)
- [x] 4.1 `systems/combat.ts`: `levelMult` = linear(1, ENEMY.levelScale, level - 1); elite promotion `friction / RATING.eliteDiv`
- [x] 4.2 `systems/flow.ts`: `sceneLevel` stacks level and `restockLevel` as linear curves
- [x] 4.3 `systems/player.ts`: weapon level multiplier = linear(1, LEVEL_DAMAGE_GROWTH, level - 1)
- [x] 4.4 `systems/rating.ts`: Compliance per kill `1 + streak / streakDiv`; `systems/player.ts` streak attack-speed `min(36, streak * 3)`
- [x] 4.5 `level/tuning.ts` STACKS_SCALING (`sizePerDepth`, `packStepDepth`, `plywoodPerDepth`) as linear and stepped curves (`spawnsPerDepth` is unused; spawn range stays in `placementTuning.ts`)

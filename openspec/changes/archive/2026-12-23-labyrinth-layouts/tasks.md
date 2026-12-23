## 1. Adapter
- [x] 1.1 Read each Labyrinthos algorithm's tile convention correctly; drop `Metroidvania` (global RNG)
- [x] 1.2 Pass cellular options through the adapter

## 2. Generation
- [x] 2.1 Add `src/sim/level/labyrinth.ts`: sector roll, chamber choice, rock carving, pocket fill
- [x] 2.2 Call it from `generateSector` after macro topology, before walls
- [x] 2.3 Tuning in `LABYRINTH` (`tuning.ts`)

## 3. Tests
- [x] 3.1 `tests/unit/level/labyrinth.test.ts` covers every scenario
- [x] 3.2 Regenerate `tests/golden/levels.json` (`UPDATE_GOLDEN=1`)

- [x] 3.3 Add and verify central cover in cave interiors for owner decision 10

## 4. Review
- [x] 4.1 Owner looks at a cave-interior sector in game and signs off the look (approved by the owner on 23 Dec 2026 as built)

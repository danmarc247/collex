## 1. Package and adapter
- [x] 1.1 `npm install --save-exact rot-js@2.2.1`; deep imports only
- [x] 1.2 `src/sim/level/rotAdapter.ts`: coordinate conversion, `withSeed`, `generateRotCaveMask`, `hexFov`, `hexPath`; `markUsed('rot-js')`
- [x] 1.3 Library registry entry, library lab sample, README library row

## 2. Generation
- [x] 2.1 `LABYRINTH.engine` (default `'rot'`) and `LABYRINTH.rot` settings in `tuning.ts`
- [x] 2.2 `labyrinth.ts` calls the chosen adapter; the rest of the pass is unchanged
- [x] 2.3 Tune the hex rule; sweep at least 300 seeds across the three themes, all valid on the first attempt

## 3. Tests
- [x] 3.1 `tests/unit/level/rotCaves.test.ts` covers every scenario
- [x] 3.2 `tests/unit/level/labyrinth.test.ts` passes the `labyrinthos` engine where it checks Labyrinthos output
- [x] 3.3 Regenerate `tests/golden/levels.json` (`UPDATE_GOLDEN=1`)

## 4. Review
- [ ] 4.1 Owner compares rot and Labyrinthos caves in game and signs off the look
- [x] 4.2 Owner rules on the Labyrinthos licence; if dropped, set nothing (default is `rot`) and remove the package and adapter (owner dropped Labyrinthos on 20 Dec 2026; package and adapter removed)

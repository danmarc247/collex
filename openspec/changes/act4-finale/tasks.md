## 1. Scene and entry (tests first)

- [ ] 1.1 Failing unit tests in `tests/unit/sim/finale.test.ts` for the entry, scene layout and phase table of `specs/finale-stage/spec.md`
- [ ] 1.2 `src/sim/actions.ts`: add `plenum` to `SceneId`; hand-built level `src/sim/level/plenum.ts` (48 by 48 cells, chair at the centre, tileset `wet_room_finale`); level hash golden
- [ ] 1.3 `src/sim/systems/flow.ts`: the exit of a stacks floor leads to `plenum` when chapter 16 is due

## 2. Phases

- [ ] 2.1 `src/sim/systems/finale.ts`: phase machine (Address, Pivot, Ensemble, Silence, Ending) driven by tick, player actions and story flags passed in as plain values; no ink import in the sim
- [ ] 2.2 Ensemble: spawn the 12 operatives (3 stand-ins, 3 heretics, 6 enforcers), the lie-flat death state, Ensemble tuning in `src/sim/tuning.ts`
- [ ] 2.3 Silence trigger: 480 steps without an attack while allowed; `story/act4.ink` one knot jump to `ch16_silence`; test with friction 14 and 15

## 3. Ending, save and collapse

- [ ] 3.1 `src/game/game.ts` and `src/game/collapse.ts`: start the Collapse 180 steps after the ending in `plenum`; HUD melt to `>` in `src/game/hud/collapse.ts`
- [ ] 3.2 `src/game/storage.ts`: remove the run save and story state at Collapse start; keep `endings` (unique list); title shows START NEW TAKE only
- [ ] 3.3 `tests/unit/game/collapseSequence.test.ts`: the checkpoints of `specs/collapse-sequence-test/spec.md` with an injected dt of 1/60 s
- [ ] 3.4 Browser test `tests/browser/finale.browser.test.ts` at `/?test=1&seed=7&scene=plenum&forceWebGL=1`

## 4. Review

- [ ] 4.1 `npm run verify`; clip of Address, Ensemble, Silence and Collapse with the fixed-camera gallery
- [ ] 4.2 Owner answers the questions in `design.md` and signs off the finale

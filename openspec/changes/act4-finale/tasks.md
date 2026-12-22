## 1. Scene and entry (tests first)

- [x] 1.1 Failing unit tests in `tests/unit/sim/finale.test.ts` for the entry, scene layout and phase table of `specs/finale-stage/spec.md`
- [x] 1.2 Hand-built level for the Sector 5 zone `wet_room_finale` in `src/sim/level/wetRoomFinale.ts` (48 by 48 cells, chair at the centre); no new scene id; level hash golden
- [x] 1.3 (`src/sim/systems/campaignGate.ts`; played in `tests/e2e/campaign-end.spec.ts`) The gate of Outpost V leads to `wet_room_finale` at level 30 with the three Sector 5 zones cleared, chapter 15 told and knowledge 90; move `chapter_ready(16)` in `story/globals.ink` from the Stacks to this zone; test that no Stacks floor and no Sector 4 zone starts it

## 2. Phases

- [x] 2.1 `src/sim/systems/finale.ts`: phase machine (Address, Pivot, Ensemble, Sovereign, Silence, Ending) driven by tick, player actions and story flags passed in as plain values; no ink import in the sim
- [x] 2.2 Ensemble: spawn the 12 operatives (3 stand-ins, 3 heretics, 6 enforcers), the lie-flat death state, Ensemble tuning in `src/sim/systems/finaleTuning.ts`
- [x] 2.3 Silence trigger: 480 steps without an attack while allowed (`src/sim/systems/finale.ts`), fed from the running game, which holds the enemies (`src/sim/systems/finaleRuntime.ts`)
- [x] 2.4 Hand over from the Ensemble to the final boss of `sector5-enemies-and-finale-boss` and from its core countdown to the ending; test both endings (depends on tasks 2.1 and 2.3 of that change)
- [x] 2.4a Story side: chapter 16 ends with the Pale Sovereign risen, `chapter_16_sovereign_down` sets `renewal` (tests in `tests/unit/story/compile.test.ts` and `spec.test.ts`)
- [x] 2.4b Play the Pale Sovereign's lines (`story/act4.ink`) through the narrator, one test per trigger: `sovereign_floor_rings` at the first shockwave below 75 percent health, `sovereign_folds_room` at 40 percent, `bark_sovereign_player_hurt` once per attempt below 30 percent player health, `bark_sovereign_after_death` in place of the entrance after a death in this fight, `bark_sovereign_player_still` at 180 and 330 steps without an attack where refusal is allowed, `sovereign_core` at the start of the core countdown, `chapter_16_sovereign_rises` when the twelfth operative is down, `chapter_16_ensemble_silence` or `chapter_16_sovereign_silence` at step 480 of a Silence in the Ensemble or Sovereign phase (the moments come from `stepFinale`, the knots from `src/game/story/finaleCues.ts`), `chapter_16_sovereign_down` when it is defeated in the story, `bark_sovereign_again` for each free roam fight
- [ ] 2.4c Display name for the speaker `sovereign` (done in the talk panel and in subtitles) and subtitle colour (owner decides)
- [x] 2.5 (`src/game/finale/`, waits for the owner's look in 4.2) The notice that refusing skips the Pale Sovereign and its rewards: at the pivot, after 180 steps without an attack with a countdown, during Silence and at the last words; test each scenario
- [x] 2.6 (`finaleGate.ts`, `finaleRewards.ts`) Free roam fight against the Pale Sovereign: gate, start in the Sovereign phase, no refusal or ending, first-defeat rewards once per character, exit after the defeat; test each scenario

## 3. Ending, save and collapse

- [x] 3.1 (the Collapse waits for the closing lines: `src/game/endingWatch.ts`; the melt: `src/game/finale/hudMelt.ts`, waits for the owner's look in 4.2) Start it 180 steps after they are closed; HUD melt to `>` in `src/game/hud/collapse.ts`
- [ ] 3.2 `src/game/storage.ts`: no ending deletes a save; every ending is saved the moment it is reached (`src/game/endingWatch.ts`), and RESUME stands in Outpost V (coordinator, 22 Dec: no extra title choice, a new take is a new unit); played in `tests/e2e/campaign-final-fight.spec.ts` and `tests/e2e/campaign-refusal.spec.ts`. Also done: every ending unlocks free roam (`recordStoryOver`, told by the story after each load); a list of endings is dropped, nothing read it
- [x] 3.3 `tests/unit/game/collapseSequence.test.ts`: the checkpoints of `specs/collapse-sequence-test/spec.md` with an injected dt of 1/60 s
- [ ] 3.4 Play both ends in a real browser with `?test=1&seed=7&forceWebGL=1`: `tests/e2e/campaign-end.spec.ts` (victory), `tests/e2e/campaign-final-fight.spec.ts` (all three phases, real boss health, player invulnerable) and `tests/e2e/campaign-refusal.spec.ts` (refusal, Collapse, reload)

## 4. Review

- [ ] 4.1 `npm run verify`; clip of Address, Ensemble, Silence and Collapse with the fixed-camera gallery
- [ ] 4.2 Owner signs off the finale, including the refusal notice

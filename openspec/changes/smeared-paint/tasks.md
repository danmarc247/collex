## 1. Smeared brush (tests first)

- [x] 1.1 Failing sim tests `tests/unit/sim/killSplatEvent.test.ts`: angle and streak worked example (0.9273 rad, 2.6 m), cap 3.5 m, `cut_to_black` event unchanged, existing sim goldens and `combat` stream unchanged
- [x] 1.2 `src/sim/systems/combat.ts` `killEnemy`: angle from the player-to-enemy direction plus the jitter of the existing draw, streak `min(3.5, 1.3 x radius)`; `src/sim/systems/paint.ts` `splatBlob` takes the streak
- [x] 1.3 Failing browser tests `tests/browser/paintBrush.browser.test.ts`: island rule over 12 colour and radius cases (and a copy of the old brush that must fail at least 3), hue test, operation count at most 48, equal pixels for equal events, no upload without a splat
- [x] 1.4 `src/game/view/level/paint/brushes.ts` and `PAINT` in `tuning.ts`: new kill brush (pool, satellites, smear, bristles, scrape, 2 drips, 3 speckles, hue jitter); the halberd streak gains the bristles
- [x] 1.5 Fixed-camera before and after captures of a floor after the same scripted fight (`?test=1&seed=7`), at 2 densities of kills, for corroded_noir and white_void

## 2. Decay setting

- [x] 2.1 Failing sim tests `tests/unit/sim/paintDecay.test.ts`: off changes nothing and allocates nothing; the worked example (cell 1000, tick 600, clears at 4240); dissolve within one second; rewrite resets; void immune; foam expires; cap of 128 with 300 due; determinism over two runs; movement effect ends; snapshot count
- [x] 2.2 `src/sim/traits.ts` (`PaintGrid.born`, only with decay on), `src/sim/sim.ts` and `create.ts` (`paintDecaySteps`), `src/sim/systems/paint.ts` (slice scan, writes record the tick), `src/sim/events.ts` (`paintExpire`)
- [x] 2.3 Failing tests for the setting: schema default `off` for old objects, menu texts, mid-level change applies at the next load, `?paintDecay=` in test mode
- [x] 2.4 `src/game/storage.ts`, `src/game/hud/state.ts`, the settings menu and `src/game/hud/strings.ts`: row FLOOR PAINT with three values; `src/game/game.ts` passes the value at level entry
- [x] 2.5 View: `paintLayer.ts` erase on `paintExpire` (soft hex, one upload per frame), browser tests of the three scenarios

## 3. Review

- [x] 3.1 Owner approved optional expiry at 300 s or 60 s with permanent paint by default on 2026-12-22
- [x] 3.2 Owner approved directional kill paint on 2026-12-22 after comparing both floors at 3 and 18 kills

## 1. Rules

- [x] 1.1 Failing unit tests `tests/unit/lootFilter.test.ts`: matching, empty conditions, first match, disabled, order, 32-rule limit, safety rules (tier 6, paradox, first of a base), the four presets, compact label text
- [x] 1.2 `src/game/lootFilter.ts`: types, zod schema with defaults, `evaluate(item, rules, seenBases)`, presets, `NEVER_HIDE`
- [x] 1.3 Failing test: same seed and inputs give identical snapshots with the filter off and strict; keep the filter out of `src/sim`

## 2. Effects

- [ ] 2.1 Failing browser tests: hidden label absent from `HudState.loot`, compact label, beam off keeps the box, sound none starts no voice, evaluation count 10 over 300 frames
- [ ] 2.2 Apply the result in `hudSync.ts` (labels), `fx/drops.ts` (beam and ring per drop) and the drop and pickup sound call sites; cache the result per drop id

## 3. Settings and editor

- [x] 3.1 Failing tests: `lootFilter` field with default, old settings, malformed filter (`tests/browser/saveSettings.browser.test.ts`)
- [ ] 3.2 `state.ts`, `storage.ts`, `strings.ts` and the settings button; needs `menu-screen-stack` (or pushes through today's dialog until it lands)
- [ ] 3.3 Failing browser tests for the editor: reorder by keyboard, live counts "41 of 100", Escape pops and saves
- [ ] 3.4 `src/game/hud/lootFilterScreen.ts` and `lootFilter.css`

## 4. Review

- [ ] 4.1 Capture the editor at 1280x720 and 640x360 into `review/`
- [ ] 4.2 Owner signs off the editor and decides whether the three safety rules stay

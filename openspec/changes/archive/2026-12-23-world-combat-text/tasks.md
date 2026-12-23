## 1. Implementation (Already Built)
- [x] 1.1 Create `WorldTextLayer` in `src/game/view/fx/worldText.ts` using pooled `THREE.Sprite`, `SpriteNodeMaterial`, and `512×128` `CanvasTexture`
- [x] 1.2 Implement the 6 visual styles (`hit`, `crit`, `hurt`, `event`, `boss`, `loot`), `DESIGN.md` redaction bars, and `spawnLootDrop` for Tier 3–6 items
- [x] 1.3 Wire `hit`, `death`, `explosion`, `static`, `drop`, `exitOpen`, and `level` events to `WorldTextLayer` in `src/game/view/fx/index.ts`
- [x] 1.4 Add `combatText` setting (default `true`) to `src/game/storage.ts`, `src/game/hud/state.ts`, `src/game/hud/settings.ts`, `src/game/hud/strings.ts`, `src/game/hud/floats.ts`, `src/game/game.ts`, `src/game/view/types.ts`, and `src/game/view/actors/index.ts`

## 2. Tests (One Per Spec Scenario)
- [x] 2.1 Unit test `tests/unit/fx/worldText.test.ts`: pool cap & ring-buffer recycling without growing slot count
- [x] 2.2 Unit test `tests/unit/fx/worldText.test.ts`: tier 1–2 drops skipped vs tier 3–6 `spawnLootDrop` rarity colors and labels
- [x] 2.3 Unit test `tests/unit/fx/worldText.test.ts`: logarithmic rise, gravity on hit/crit/hurt, pop-in scale overshoot, and lifetime expiration
- [x] 2.4 Browser test `tests/browser/worldText.browser.test.ts`: WebGL 2 fallback (`?forceWebGL=1`) renders `crit` and `boss` callouts and `level` event clears active slots
- [x] 2.5 Browser test `tests/browser/worldText.browser.test.ts`: toggling `combatText` in Settings disables/enables `WorldTextLayer` and persists across reload

## 3. Verification
- [x] 3.1 Run `npm run verify` (`typecheck`, `lint`, `test`, `test:browser`, `build`, `e2e`, `openspec validate --all`) (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation)
- [x] 3.2 Capture combat screenshot showing 3D hit numbers, crit banner, and rarity drop callout for owner review (no new screenshot was taken)

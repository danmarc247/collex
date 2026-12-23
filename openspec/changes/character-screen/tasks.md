## 1. Store
- [x] 1.1 Add the read-only `character` block to `HudState` and copy it in `hudSync.ts`

## 2. Modules (`src/game/hud/character/`)
- [x] 2.1 `characterMath.ts`: pure layout, delta, waterfall and range maths over sim functions
- [x] 2.2 `ticker.ts`: one rAF loop while open, D3 interpolators, end state at once under reduced motion
- [x] 2.3 `radar.ts`, `waterfall.ts`, `itemCards.ts`, `compareChart.ts`, `xpRing.ts`, `avatar.ts`
- [x] 2.4 `characterScreen.ts` and `character.css`
- [x] 2.5 Narrow D3 imports in `inventoryViz.ts`

## 3. Inventory panel
- [x] 3.1 Unified CHARACTER & GEAR and extension tabs, keyboard and gamepad reachable
- [x] 3.2 Bag hover and focus drive the compare chart and the avatar pose

## 4. Tests
- [x] 4.1 `tests/unit/hud/characterMath.test.ts` covers the maths scenarios
- [x] 4.2 `tests/browser/characterScreen.browser.test.ts` covers the screen scenarios

## 5. Review
- [x] 5.1 Bundle: HUD chunk grows by no more than about 40 kB gzip
- [x] 5.2 Owner looks at the character tab at 640x360, 1280x720 and 4K and signs off the look
- [x] 5.3 Capture and check 640x360 and 4K screenshots (Auto scale checked 2026-12-23 in `review/scales/character-{640,3840}.png`, Collex-8r0)
- [x] 5.4 Route `d3-*` imports of `src/game/hud/character/` through one HUD D3 adapter (architecture boundaries test allowlist)
- [x] 5.5 Ask for a pure sim export of weapon damage and crit (`weaponDamage` needs a sim view stub; crit formula mirrors `critOf` with `PLAYER` constants)

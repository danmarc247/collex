## 1. Triad UI & Data (Already Built)
- [x] 1.1 Build `INSTALLMENTS` (5 Installments, 5 Outpost hubs, 16 Zones) in `src/game/view/level/tilesets.ts` and `TILESET_ECOLOGIES` boss rosters in `src/sim/enemies/ecology.ts`
- [x] 1.2 Implement `createWorldMap` (`COLLEX // WORLD SECTOR ATLAS [N]`) in `src/game/hud/worldMap.ts` with triad legend, swatches, `NOIR`/`HIGH-KEY`/`FINALE` tags, boss names, active highlighting, and 1-click deployment
- [x] 1.3 Wire `[N]` toggle and `Escape` dismissal in `src/game/hud/index.ts` and style `.dlg-world-map` / `.wm-*` in `src/game/hud/hud.css`
- [x] 1.4 Implement Circular Radar and `[M]` Local Fog-of-War Hex Map in `src/game/hud/minimap.ts` and `src/game/hud/minimap/*`

## 2. Triad Integration Polish
- [ ] 2.1 Ensure opening `[N]` closes the `[M]` Local Map if open so the two overlays are mutually exclusive
- [ ] 2.2 Add `[ATLAS N]` quick-switch button in the Local Map overlay header (and clean up stale `[W]` comment in `worldMap.ts`)
- [ ] 2.3 Extract pure `deployParamsForNode(currentSearch, scene, tileset)` helper in `worldMap.ts` for deterministic testing

## 3. Tests (One Per Spec Scenario)
- [ ] 3.1 Unit test `tests/unit/hud/worldAtlas.test.ts`: 5 Installments / 5 Outposts / 16 Zones census and `deployParamsForNode` URL mapping preserving unrelated params
- [ ] 3.2 Browser test `tests/browser/worldAtlas.browser.test.ts`: mutual exclusion between `[M]` and `[N]`, `Escape` restores play without pausing
- [ ] 3.3 Browser test `tests/browser/worldAtlas.browser.test.ts`: `[ATLAS N]` quick trigger opens atlas and focuses inside dialog
- [ ] 3.4 Browser test `tests/browser/worldAtlas.browser.test.ts`: swatch color, tag (`NOIR` / `HIGH-KEY` / `FINALE`), boss telemetry line, and `is-active` highlight for `?tileset=polarized_prism`
- [ ] 3.5 Browser test `tests/browser/worldAtlas.browser.test.ts`: `hud.capturesInput()` is `true` while open and `false` after closing

## 4. Verification
- [ ] 4.1 Run `npm run verify` and capture screenshots of the Circular Radar, `[M]` Local Map, and `[N]` World Sector Atlas for owner review

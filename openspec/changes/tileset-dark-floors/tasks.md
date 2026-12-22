## 1. Assets & Loader (Already Built)
- [x] 1.1 Fetch 8 Poly Haven CC0 1K WebP texture sets (`ph_painted_concrete`, `ph_hangar_concrete`, `ph_cracked_concrete`, `ph_rusty_metal`, `ph_slate`, `ph_terrazzo`, `ph_rough_concrete`, `ph_white_plaster`) into `public/assets/textures/`, update `assets-src/manifest.json`, `assets-src/SOURCES.md`, and `scripts/fetch-polyhaven-textures.mjs`
- [x] 1.2 Implement `FLOOR_SETS`, `retainFloorSet`, `releaseFloorSet`, and linear `mean` normalization metadata in `src/game/view/level/floor/floorSurfaces.ts`

## 2. Floor Material & Lighting Integration
- [ ] 2.1 Add `TILESET_FLOOR` mapping all 21 `TILESETS` entries to `FloorSetId`, tile repeat, and surface motif (`standard`, `honeycomb`, `chalk_cell`, `hairline`)
- [ ] 2.2 Update `floorMaterial.ts` to normalize albedo via `FloorSet.mean` and apply TSL surface motifs (`ref-18`, `ref-33`, `ref-07`) with solid opaque terrain (`transparent: false`)
- [ ] 2.3 Wire `retainFloorSet` / `releaseFloorSet` and await `ready` in `floorView.ts` and `src/game/view/level/index.ts`
- [ ] 2.4 Calibrate dark-biome chiaroscuro contrast in `keyLight.ts`, `atmosphere/sky.ts`, and `tuning.ts` while keeping reference `LevelView` draw calls `<= 110`

## 3. Tests (One Per Spec Scenario)
- [ ] 3.1 Unit test `tests/unit/view/floorSurfaces.test.ts`: all 21 `TILESETS` map to valid `FLOOR_SETS` entries with valid `mean` and tile scales
- [ ] 3.2 Browser test `tests/browser/floorTileset.browser.test.ts`: `ph_slate` vs `ph_terrazzo` mean-normalized tinting behaves cleanly
- [ ] 3.3 Browser test `tests/browser/floorTileset.browser.test.ts`: `retainFloorSet` awaits `ready` and `releaseFloorSet` disposes GPU textures at refcount 0
- [ ] 3.4 Browser test `tests/browser/floorTileset.browser.test.ts`: `corroded_noir` uses `#000000` background, zero fog, lower fill than `white_void`, and solid opaque floor material
- [ ] 3.5 Browser test `tests/browser/levelView.browser.test.ts`: reference level draw calls stay `<= 110` under `?forceWebGL=1` with zero errors

## 4. Verification & Owner Review
- [ ] 4.1 Run `npm run verify`
- [ ] 4.2 Capture fixed-camera gallery across `corroded_noir`, `ferrofluid_forge`, `cyanotype_vault`, `white_void`, and `hub` (`projection_sanctuary`) comparing against `ref-05`, `ref-12`, `ref-18`, `ref-33`, `ref-77`
- [x] 4.3 Obtain owner sign-off on chiaroscuro darkness vs `GAME.md` exposure guard (`AGENTS.md` Rule 13) (owner approved current visuals 2026-12-22, Collex-qy1a)

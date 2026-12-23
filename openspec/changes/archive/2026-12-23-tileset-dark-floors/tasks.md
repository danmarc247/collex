## 1. Assets & Loader (Already Built)
- [x] 1.1 Fetch 8 Poly Haven CC0 1K WebP texture sets (`ph_painted_concrete`, `ph_hangar_concrete`, `ph_cracked_concrete`, `ph_rusty_metal`, `ph_slate`, `ph_terrazzo`, `ph_rough_concrete`, `ph_white_plaster`) into `public/assets/textures/`, update `assets-src/manifest.json`, `assets-src/SOURCES.md`, and `scripts/fetch-polyhaven-textures.mjs`
- [x] 1.2 Implement `FLOOR_SETS` and linear `mean` normalization metadata in `src/game/view/level/floor/floorSurfaces.ts`

## 2. Floor Material & Lighting Integration
- [x] 2.1 Add `TILESET_FLOOR` mapping all 21 `TILESETS` entries to a scan, tint, finish and motif (`none`, `honeycomb`, `chalk_cells`)
- [x] 2.2 Update `floorMaterial.ts` to normalize albedo via the scan mean and apply the TSL motifs with solid opaque terrain (`transparent: false`)
- [x] 2.3 Load the floor scan through `loadSurface` before the reveal and release it with its Sector
- [x] 2.4 Calibrate dark-biome contrast in `keyLight.ts`, `atmosphere/sky.ts`, and `tuning.ts` while keeping reference `LevelView` draw calls `<= 110`

## 3. Tests (One Per Spec Scenario)
- [x] 3.1 Unit test `tests/unit/view/floorSurfaces.test.ts`: all 21 `TILESETS` map to a registered scan, three different ones per Sector
- [x] 3.2 Browser test `tests/browser/floorTileset.browser.test.ts`: the stored mean of all 16 scans matches the shipped picture
- [x] 3.3 Browser test `tests/browser/assetMemorySoak.browser.test.ts`: leaving a Sector disposes the scan and restores the counters
- [x] 3.4 Unit test `tests/unit/view/floorSurfaces.test.ts`: `corroded_noir` uses `#000000` background, no fog, lower fill than `white_void`, and every floor is solid and opaque
- [x] 3.5 Browser test `tests/browser/levelView.browser.test.ts`: reference level draw calls stay `<= 110` under `?forceWebGL=1` with zero errors

## 4. Verification & Owner Review
- [x] 4.1 Run `npm run verify`
- [x] 4.2 Capture fixed-camera gallery across `corroded_noir`, `ferrofluid_forge`, `cyanotype_vault`, `white_void`, and `hub` (`projection_sanctuary`): [picture](../../../../docs/engineering/media/decisions/dark-floors.jpg)
- [x] 4.3 Obtain owner sign-off on chiaroscuro darkness vs `GAME.md` exposure guard (`AGENTS.md` Rule 13) (owner approved current visuals 2026-12-22, Collex-qy1a)

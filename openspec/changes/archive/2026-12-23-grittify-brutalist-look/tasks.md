## 1. Chiaroscuro Lighting & Post-Processing (`src/engine/look.ts`, `src/game/view/level/tilesets.ts`)

- [x] 1.1 Calibrate `LOOK` (`exposure: 1.0`, `bloom: { strength: 0.16, radius: 0.14, threshold: 0.96 }`, `ao` `0.9`, `grain: 0.16`, `vignette: 0.28`, `rgbShiftBase: 0`) and replace neon/rainbow warp and collapse tints with monochrome silver/chalk + arterial crimson/cyan in `src/engine/look.ts`
- [x] 1.2 Lower dark-biome `ambientScale` (`0.34–0.36`), enforce `#000000` `bgColor` and `wallTopTint`, and mute regional floor/wall tints across `TILESETS` in `src/game/view/level/tilesets.ts`

## 2. Scanned PBR Terrain & Industrial Props (`src/engine/assets/manifest.ts`, `src/game/view/level/`)

- [x] 2.1 Fetch and register 24 scanned CC0 Poly Haven and ambientCG PBR texture sets (`acg_b4_*`, `acg_b5_*`, `ph_b5_*`, `ph_b6_*`) in `SURFACES` (`src/engine/assets/manifest.ts`) and `assets-src/SOURCES.md`
- [x] 2.2 Expand `FLOOR_SETS` to 16 scanned floor sets in `floorSurfaces.ts`, update all 21 `TILESET_FLOOR` entries, and clamp mean-normalized floor albedo (`max(float(0))`) in `floorMaterial.ts`
- [x] 2.3 Update `TILESET_PROPS` in `src/game/view/level/props/tilesetProps.ts` so all 21 tilesets map all 8 `PropKind` slots to weathered Poly Haven `ph_*.glb` props

## 3. Gritty Enemies, Weapons & Six Hard Sci-Fi Bosses (`src/game/view/actors/`, `src/sim/enemies/`)

- [x] 3.1 Forge gritty surface-worn enemy, landmark, weapon, and hero/operator GLBs (`scripts/lib/gritty-atlas.mjs`, `scripts/forge-*.mjs`) and verify all 17 `ENEMY_ARCHETYPE_GLBS` and 5 `WEAPON_GLBS` resolve on disk
- [x] 3.2 Verify all 6 Meshopt-compressed boss archetype GLBs (`BOSS_MODELS`), `TILESET_ECOLOGIES`, and `bossChoreography.ts` meet triangle/material budgets and contain zero legacy film-set terminology

## 4. Clinical Monochrome Telemetry HUD (`src/game/hud/`)

- [x] 4.1 Strip translucent neon glass/glow from `src/game/hud/hud.css` (`--glass-strong: #000000`, `--border-neon: #3a3d45`, `box-shadow: none`, `border-radius: 0`, `2px` status rails, canonical `DESIGN.md` accents)
- [x] 4.2 Verify clinical telemetry labels (`strings.ts`), 1px hairline SVG item icons (`itemIcons.ts`), and zero-DOM-leak HUD updates (`hud.browser.test.ts`, `kineticUi.browser.test.ts`)

## 5. Automated Verification (One Per Spec Scenario)

- [x] 5.1 Scenario `Rest-state post stack enforces chiaroscuro look without resting blur`: `tests/browser/renderer.browser.test.ts` passes on WebGL 2 fallback
- [x] 5.2 Scenario `Core scenes boot within draw-call and triangle budgets on WebGL 2`: `tests/e2e/boot.spec.ts` verifies `reference`, `hub`, `tenement`, `foundry`, and `stacks` within `<= 300` draw calls and `<= 500000` triangles
- [x] 5.3 Scenario `All 21 tilesets map to distinct scanned floor sets within budget`: `tests/browser/levelView.browser.test.ts` verifies all 21 `TILESET_FLOOR` mappings, `#000000` void with zero fog on dark biomes, and `<= 110` draw calls
- [x] 5.4 Scenario `Every tileset maps all 8 prop slots to existing Poly Haven GLBs`: `tests/unit/level/tilesetProps.test.ts` verifies all 21 tilesets x 8 `PropKind` `ph_*.glb` files
- [x] 5.5 Scenario `All 17 enemy archetypes, 6 boss archetypes, and 5 weapon classes resolve cleanly`: `tests/unit/actors/enemyModels.test.ts`, `weaponModels.test.ts`, `bossModels.test.ts`, `bossArchetypes.test.ts`, and `tests/unit/ecology.test.ts` pass
- [x] 5.6 Scenario `HUD telemetry labels, icons, and live updates follow clinical monochrome rules`: `tests/unit/hud/strings.test.ts`, `tests/unit/hud/itemIcons.test.ts`, `tests/browser/hud.browser.test.ts`, `tests/browser/itemIcons.browser.test.ts`, and `tests/browser/kineticUi.browser.test.ts` pass

## 6. Full Verification & Owner Visual Sign-Off

- [x] 6.1 Run `npm run verify` and capture fixed-camera before/after screenshots across `reference`, `hub`, `tenement`, `foundry`, `stacks`, and HUD panels on `?forceWebGL=1` and WebGPU
- [x] 6.2 Obtain explicit owner sign-off on the grittified look and feel (`Collex-2hx`, `AGENTS.md` Rule 13) (owner approved current visuals 2026-12-22, Collex-qy1a)

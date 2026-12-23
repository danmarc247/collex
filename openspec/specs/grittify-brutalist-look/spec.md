# grittify-brutalist-look Specification

## Purpose

Give the world and HUD a worn industrial appearance while keeping hazards and controls readable.

## Requirements

### Requirement: Chiaroscuro post-processing and WebGL 2 fallback parity
The renderer look module (`LOOK` and `createPipeline` in `src/engine/look.ts`) SHALL configure `ACESFilmicToneMapping` with `exposure: 1.0`, tight high-threshold bloom (`strength: 0.16`, `threshold: 0.96`), deeper ambient occlusion (`strength: 0.9`), film grain (`0.16`), corner vignette (`0.28`), and `rgbShiftBase: 0`, and SHALL compile cleanly on the `?forceWebGL=1` backend within frame budgets.

#### Scenario: Rest-state post stack enforces chiaroscuro look without resting blur
- **WHEN** `applyLook` and `createPipeline` initialize on the WebGL 2 fallback (`forceWebGL: true`) with all post-processing stages enabled
- **THEN** `renderer.toneMappingExposure` equals `1.0`, `LOOK.rgbShiftBase` equals `0`, `pipeline.steps` compiles all 9 stages (`scene` through `fxaa`), and rendering produces non-zero triangles without runtime errors

#### Scenario: Core scenes boot within draw-call and triangle budgets on WebGL 2
- **WHEN** `reference`, `hub`, `tenement`, `foundry`, and `stacks` boot with `/?test=1&seed=7&forceWebGL=1`, step 30 ticks, and render one frame
- **THEN** `window.__game.snapshot()` reports `backend: 'webgl2'`, `flow: 'playing'`, `drawCalls <= 300`, `triangles <= 500000`, and zero page or console errors

### Requirement: Brutalist scanned PBR terrain and matte void framing
All 21 regional and Outpost tilesets (`TILESET_IDS`) SHALL map via `TILESET_FLOOR` to registered `FLOOR_SETS` and `SURFACES` scanned CC0 PBR sets with clamped non-negative mean-normalized albedo, dark biomes SHALL render with `#000000` background void and zero murky fog, and the reference level view SHALL stay within `110` draw calls.

#### Scenario: All 21 tilesets map to distinct scanned floor sets within budget
- **WHEN** `TILESET_FLOOR` is checked for all 21 `TILESET_IDS` and `LevelView` renders a reference level under `?forceWebGL=1`
- **THEN** every tileset resolves to a registered `FLOOR_SETS` and `SURFACES` entry across at least 10 distinct scans with 21 unique floor configurations, dark tilesets omit fog with `#000000` void, and total draw calls stay at or below `110`

### Requirement: Industrial Poly Haven props, gritty enemies, bosses, and weapons
All 21 tilesets SHALL map all 8 `PropKind` slots (`crate`, `barrel`, `barrel_red`, `dumpster`, `ac_unit`, `terminal`, `floodlight_stand`, `rubble`) to existing CC0 Poly Haven `ph_*.glb` assets, all 17 `ENEMY_ARCHETYPE_GLBS`, 5 `WEAPON_GLBS`, and 6 `BOSS_MODELS` archetypes SHALL resolve to valid `.glb` files on disk within triangle/material budgets, and runtime/sim registries SHALL contain zero legacy film-set terminology.

#### Scenario: Every tileset maps all 8 prop slots to existing Poly Haven GLBs
- **WHEN** `propSpecsFor` is evaluated for every entry in `TILESET_IDS`
- **THEN** each tileset returns all 8 `PropKind` slots backed by existing `public/assets/props/ph_*.glb` files and all 21 tilesets produce distinct prop combinations

#### Scenario: All 17 enemy archetypes, 6 boss archetypes, and 5 weapon classes resolve cleanly
- **WHEN** `ENEMY_ARCHETYPE_GLBS`, `enemyGlbFor`, `WEAPON_GLBS`, `BOSS_MODELS`, and `TILESET_ECOLOGIES` are validated against files on disk
- **THEN** all 17 enemy GLBs, 5 weapon GLBs, and 6 Meshopt-compressed boss GLBs (`<= 8000` triangles, `<= 2` materials) exist on disk, every `(tileset, kind)` pair resolves, and zero film-set terms appear in boss or ecology specs

### Requirement: Clinical monochrome telemetry HUD without glowing sci-fi chrome
The HUD (`src/game/hud/hud.css`, `strings.ts`, `itemIcons.ts`) SHALL present sharp `#000000`/`#0A0A0C` panels with `#3a3d45` hairlines, zero soft glowing box shadows (`box-shadow: none`), hard sci-fi telemetry labels (`INTEGRITY`, `STAMINA`, `RATING`, `ENTROPY`, `[TGT]`/`[PRIME]`/`[NODE]`), and 1px hairline technical SVG item icons without per-frame DOM growth.

#### Scenario: HUD telemetry labels, icons, and live updates follow clinical monochrome rules
- **WHEN** `labelsFor`, `ICON_SET`, and `createHud` run across straight/decayed states, 36 item bases + 6 slot placeholders, and 300 store updates
- **THEN** straight telemetry emits `INTEGRITY`/`STAMINA`/`RATING`/`ENTROPY` and `STAGE_MARKS` `[TGT]`/`[PRIME]`/`[NODE]`, all icon coordinates stay inside `[2, 22]` on a `24x24` grid with at most one accent fill, and 300 HUD updates produce zero extra DOM nodes

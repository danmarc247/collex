## Why

Bead `Collex-2hx` requires stripping generic, clean/glossy mainstream sci-fi tropes across Collex's lighting, post-processing, terrain, props, actors, weapons, and HUD so the entire game reads as a harsh, tactile, rain-drenched brutalist-industrial installation with clinical Swiss telemetry (`MOOD.md`, `DESIGN.md`, `style-refs/ref-01..79`, `anti-01-waving-shader-slop.jpg`).

Note on `AGENTS.md` Rule 13: All look-and-feel changes in this epic require explicit owner visual sign-off via fixed-camera before/after captures (`?forceWebGL=1` and WebGPU) before closing `Collex-2hx`.

## What Changes

- **Lighting & Post Stack (`src/engine/look.ts`):** Tighten `LOOK` for stark chiaroscuro (`exposure: 1.0`, `bloom` threshold `0.96` / strength `0.16`, deeper `ao`, `grain: 0.16`, `vignette: 0.28`, `rgbShiftBase: 0`) and replace neon-magenta/rainbow warp and collapse tints with monochrome chalk/silver traces and arterial crimson / surgical cyan accents.
- **Tileset Chiaroscuro & Scanned PBR Terrain (`src/game/view/level/tilesets.ts`, `floorSurfaces.ts`, `floorMaterial.ts`, `src/engine/assets/manifest.ts`):** Lower dark-biome `ambientScale` (`0.34–0.36`), enforce pure `#000000` void backgrounds and wall tops, expand `FLOOR_SETS` from 12 to 16 scanned CC0 1K WebP sets (plus 24 additional scanned CC0 PBR surface sets in `SURFACES`), and clamp normalized floor albedo (`max(0)`).
- **Industrial Props, Enemies, Weapons & Bosses (`tilesetProps.ts`, `enemyModels.ts`, `weaponModels.ts`, `bossModels.ts`, `ecology.ts`):** Ground all 21 tilesets in weathered Poly Haven `ph_*.glb` industrial props, dirty/weathered enemy and weapon atlas finishes, and 6 hard sci-fi boss archetypes with zero film-set/theatrical terminology.
- **Clinical Telemetry HUD (`src/game/hud/hud.css`, `strings.ts`, `itemIcons.ts`):** Strip translucent glass/glow (`--glass-strong: #000000`, `--border-neon: #3a3d45`, `box-shadow: none`, `border-radius: 0`, `2px` left accent rails) and unify HUD labels (`INTEGRITY`, `STAMINA`, `RATING`, `ENTROPY`, `[TGT]`/`[PRIME]`/`[NODE]`) and 1px hairline SVG item icons.

## Capabilities

### New Capabilities
- `grittify-brutalist-look`: Brutalist chiaroscuro lighting/post stack, scanned CC0 PBR floor and prop grittification across 21 tilesets, gritty hard sci-fi actor/weapon/boss registries, and clinical `#000000` hairline HUD telemetry.

### Modified Capabilities
- None.

## Out of scope

- Gameplay simulation mechanics, combat tuning, item stat math, or level-generation rules in `src/sim/`.
- Adding runtime npm dependencies or non-CC0 asset sources (all new textures/props are CC0 Poly Haven or ambientCG logged in `assets-src/SOURCES.md`).
- Bundling or generating music (`GAME.md` leaves music owner-supplied).

## Impact

- Code: `src/engine/look.ts`, `src/engine/assets/manifest.ts`, `src/game/view/level/tilesets.ts`, `src/game/view/level/floor/floorSurfaces.ts`, `src/game/view/level/floor/floorMaterial.ts`, `src/game/view/level/props/tilesetProps.ts`, `src/game/view/actors/{enemyModels,weaponModels,bossModels}.ts`, `src/game/hud/{hud.css,strings.ts,itemIcons.ts}`.
- Assets & Forging Scripts: `public/assets/{textures,props,enemies,weapons,bosses,landmarks}/`, `assets-src/SOURCES.md`, `scripts/lib/gritty-atlas.mjs`, `scripts/forge-*.mjs`, `scripts/fetch-*.mjs`.
- Tests: Existing unit, browser, and Playwright suites under `tests/unit/{actors,hud,level}/`, `tests/unit/ecology.test.ts`, `tests/browser/{renderer,levelView,hud,itemIcons,kineticUi}.browser.test.ts`, and `tests/e2e/boot.spec.ts`.

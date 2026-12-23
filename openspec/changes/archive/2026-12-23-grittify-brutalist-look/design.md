## Approach

Replace glossy, neon-washed sci-fi defaults across the renderer post-processing stack, regional tilesets, scanned PBR materials, industrial props, actor/weapon/boss assets, and HUD chrome with the brutalist chiaroscuro and Swiss telemetry rules in [`MOOD.md`](../../../../MOOD.md) and [`DESIGN.md`](../../../../DESIGN.md), while keeping `src/sim/` pure and deterministic per [`AGENTS.md`](../../../../AGENTS.md).

## Applicable Skills and Rules

- `look-and-lighting`: Controls tone mapping, exposure, AO, bloom thresholds, vignette, grain, and owner visual sign-off (`AGENTS.md` Rule 13).
- `threejs-webgpu-tsl`: Restricts renderer/material/post-processing code to `three/webgpu`, `three/tsl`, and `three/addons/*` (`AGENTS.md` Rule 1) and enforces `?forceWebGL=1` parity (Rule 2).
- `content-standards` & `assets-sourcing`: Enforces CC0 Poly Haven / ambientCG sourcing (`assets-src/SOURCES.md`), Meshopt GLB compression, triangle/material caps, and 1K WebP texture budgets.
- `ui-input-accessibility`: Preserves sharp `0px` clinical HUD contrast, non-color tier indicators, and `prefers-reduced-motion` / `?test=1` compatibility.
- `verify-game` & `review-loop`: Requires full `npm run verify` pass plus fixed-camera screenshot evidence for owner approval.

## Modules Touched

- `src/engine/look.ts`: Calibrated `LOOK` constants and monochrome/crimson-cyan TSL warp/collapse passes (`createPipeline`).
- `src/engine/assets/manifest.ts`: Registered 24 scanned CC0 Poly Haven and ambientCG PBR surface sets (`acg_b4_*`, `acg_b5_*`, `ph_b5_*`, `ph_b6_*`) in `SURFACES`.
- `src/game/view/level/tilesets.ts`: Enforced `#000000` `bgColor` / `wallTopTint`, lowered dark-biome `ambientScale`, and muted regional wall/floor tints.
- `src/game/view/level/floor/floorSurfaces.ts` & `floorMaterial.ts`: Expanded `FLOOR_SETS` to 16 sets, mapped all 21 `TILESET_FLOOR` entries, and clamped normalized albedo with `.max(float(0))`.
- `src/game/view/level/props/tilesetProps.ts`: Mapped all 21 tilesets across all 8 `PropKind` slots using weathered Poly Haven `ph_*.glb` props.
- `src/game/view/actors/{enemyModels,weaponModels,bossModels}.ts` & `src/sim/enemies/ecology.ts`: Gritty forged GLB silhouettes/textures and pure hard sci-fi naming (zero theatrical terms).
- `src/game/hud/hud.css`, `src/game/hud/strings.ts`, `src/game/hud/itemIcons.ts`: Matte `#000000` / `#0A0A0C` panels, `#3a3d45` hairlines, `box-shadow: none`, `border-radius: 0`, telemetry strings, and hairline item icons.

## Trade-offs

- **Scanned CC0 PBR + tight post stack over heavy procedural shaders:** Expanding `FLOOR_SETS` (16 sets) and `SURFACES` keeps floor/wall grain physically grounded and avoids fragment-heavy procedural noise (`anti-01-waving-shader-slop`) while keeping `LevelView` under `110` draw calls on WebGL 2.
- **Pure CSS token overhaul over HUD rewrite:** Updating `hud.css` variables, hairlines, and shadow removals preserves existing `data-testid` hooks, accessibility attributes, and zero-allocation store update behavior (`hud.browser.test.ts`).
- **Two-part verification:** Automated code, asset-budget, terminology, and WebGL 2 render checks (`npm run verify`) run immediately; final aesthetic sign-off remains gated on owner gallery inspection (`AGENTS.md` Rule 13).

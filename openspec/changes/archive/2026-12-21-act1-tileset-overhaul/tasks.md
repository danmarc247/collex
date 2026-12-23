## 1. Prop PBR Pipeline & Sector I Prop Mapping
- [x] 1.1 Upgrade `loadPropModel` in `src/engine/assets/loader.ts` to merge multi-mesh GLB parts and preserve PBR texture maps (`normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`, `roughness`, `metalness`)
- [x] 1.2 Wire full PBR maps and gritty weathered defaults into prop materials in `src/game/view/level/index.ts` and replace `corroded_noir` hand-tool props in `src/game/view/level/props/tilesetProps.ts` with forged industrial GLBs (depends: 1.1)

## 2. Sector I Architectural Walls & Watertight `#000000` Ceilings
- [x] 2.1 Assign distinct CC0 concrete wall surfaces for all 4 Sector I tilesets in `src/game/view/level/index.ts` and export `wallSurfaceFor`
- [x] 2.2 Encode normalized vertical height in `aExpose.x` in `src/game/view/level/walls/wallGeometry.ts` and add gritty brutalist formwork, plinth, rainwater streaks, corner AO, and Sector I `wallMode` trim in `src/game/view/level/walls/wallMaterial.ts` while preserving pure unlit `#000000` ceilings (depends: 2.1)

## 3. Sector I Layered Floor Materials & Secondary Landmarks
- [x] 3.1 Differentiate `Surface.GRATE`, `Surface.FLOODED`, `Surface.ASPHALT`, and `Surface.CONCRETE` in `src/game/view/level/floor/floorMaterial.ts` and `src/game/view/level/floor/floorView.ts`, and tune Sector I floor entries in `src/game/view/level/floor/floorSurfaces.ts`
- [x] 3.2 Register secondary brutalist landmarks for `subdeck_media` (`grit_arch_drain_culvert.glb`) and `cyanotype_vault` (`grit_concrete_sluice.glb`) in `src/game/view/level/stations/landmarkAnchor.ts`

## 4. Tests & Verification
- [x] 4.1 Add unit tests `tests/unit/view/act1Tileset.test.ts` and browser test `tests/browser/act1Tileset.browser.test.ts` covering Sector I props, wall surfaces, wall geometry `aExpose` + watertight ceilings, floor surface differentiation, and Sector I secondary landmarks (depends: 1.2, 2.2, 3.1, 3.2)
- [x] 4.2 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:browser` (levelView + act1Tileset), and `npx openspec validate act1-tileset-overhaul` (depends: 4.1)

# Proposal: Sector I Tileset Overhaul

## Why

Sector I (`projection_sanctuary`, `corroded_noir`, `subdeck_media`, `cyanotype_vault`) is the player's first visual impression of Sector Zero, yet four concrete rendering gaps hold it back from the brutalist chiaroscuro bar in `MOOD.md` and `DESIGN.md`:

1. **`corroded_noir` prop mapping bug**: `tilesetProps.ts` currently maps 6 of the 8 `corroded_noir` prop slots to scaled-up hand tools (`ph_b6_sledgehammer_01`, `ph_b6_pipe_wrench`, `ph_b7_screwdriver`, `ph_b7_pliers`, `ph_b7_hatchet`, `ph_b7_jug_01`) instead of the forged brutalist industrial GLBs already present in `public/assets/props/` (`grit_noir_sump_pump`, `grit_noir_conduit_junction`, `grit_noir_callbox`, `grit_b2_rebar_barricade`, `ph_b5_flood_lights`, `ph_barrel_01`, `ph_small_lpg_tank`).
2. **Prop PBR & multi-mesh fidelity**: `loadPropModel()` currently extracts only the first sub-mesh and only the diffuse `map`, discarding normal/roughness/metalness maps and multi-part geometry, while `level/index.ts` overrides all props with uniform shiny `roughness: 0.42` plastic.
3. **Homogeneous Sector I walls & floors**: All four Sector I tilesets share a single `ph_concrete_damaged` wall scan with only a flat horizontal datum line, and floor `Surface` kinds (`CONCRETE`, `ASPHALT`, `GRATE`, `FLOODED`) collapse onto one uniform floor treatment instead of contrasting oil-stained concrete slabs, perforated steel honeycomb grating, and mirror-wet rainwater pools.
4. **Sector I secondary landmarks**: Only `corroded_noir` alternates a secondary landmark; `subdeck_media` and `cyanotype_vault` leave forged brutalist landmarks (`grit_arch_drain_culvert.glb`, `grit_concrete_sluice.glb`) unused.

## What Changes

1. **Sector I Prop & PBR Pipeline (`src/engine/assets/loader.ts`, `src/game/view/level/props/tilesetProps.ts`, `src/game/view/level/index.ts`)**:
   - Upgrade `loadPropModel()` to merge multi-mesh GLB parts cleanly (preserving UVs/normals) and carry `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`, `roughness`, and `metalness` into `PropTemplate`.
   - Wire full PBR maps and gritty weathered defaults into instanced prop materials in `level/index.ts` (zero extra draw calls).
   - Replace `corroded_noir`'s hand-tool prop mappings with authentic gritty brutalist Sector I industrial props.
2. **Sector I Architectural Walls & Pure `#000000` Ceilings (`src/game/view/level/walls/wallGeometry.ts`, `src/game/view/level/walls/wallMaterial.ts`, `src/game/view/level/index.ts`)**:
   - Assign distinct CC0 scanned concrete PBR wall sets per Sector I tileset (`ph_extra_ribbed_concrete_wall`, `ph_b7_chipped_concrete`, `ph_b5_concrete_wall_007`, `acg_b6_concrete033`).
   - Encode normalized vertical wall height in `aExpose.x` (zero extra vertices/draw calls) and add restrained brutalist formwork seams, plinth darkening, vertical rainwater runoff streaks, hex corner AO, and Sector I `wallMode` architectural trim (`corroded_conduit`, `cellular_media`, `cyanotype_wall`, `waterfall_projection`), while keeping every non-walkable ceiling (`Tile.WALL` and `Tile.VOID`) 100% pure unlit matte `#000000` with full `depthWrite`.
3. **Sector I Layered Floor Materials (`src/game/view/level/floor/floorMaterial.ts`, `src/game/view/level/floor/floorView.ts`, `src/game/view/level/floor/floorSurfaces.ts`)**:
   - Pass `surfaceKind` into `createFloorMaterial()` so `Surface.GRATE` renders perforated weathered honeycomb steel grating (`ref-18`), `Surface.CONCRETE` / `Surface.ASPHALT` render oil-stained wet brutalist concrete with distinct tonal roughness contrast, and `Surface.FLOODED` renders dark standing rainwater with deterministic rain-ripple normal perturbation.
4. **Sector I Secondary Landmarks (`src/game/view/level/stations/landmarkAnchor.ts`)**:
   - Wire `grit_arch_drain_culvert.glb` for `subdeck_media` and `grit_concrete_sluice.glb` for `cyanotype_vault` alongside `grit_ventilation_shaft.glb` for `corroded_noir`.

## Out of Scope

- Modifying `src/sim/level/*`, `tests/unit/level/*`, `tests/golden/levels.json`, or any non-Sector-I tileset gameplay logic.
- Adding new npm dependencies or procedural waving/rainbow shader effects (`anti-01-waving-shader-slop.jpg`).

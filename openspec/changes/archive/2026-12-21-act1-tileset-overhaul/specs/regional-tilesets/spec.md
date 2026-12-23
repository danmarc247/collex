# regional-tilesets Specification Delta

## ADDED Requirements

### Requirement: Sector I industrial prop fidelity and PBR maps
Sector I (`projection_sanctuary`, `corroded_noir`, `subdeck_media`, `cyanotype_vault`) SHALL map all 8 `PropKind` slots to scale-appropriate industrial/brutalist GLB props (zero scaled-up hand tools in `corroded_noir`), and `loadPropModel` SHALL merge multi-mesh GLB parts and preserve available PBR maps (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `emissiveMap`) for instanced rendering.

#### Scenario: Corroded Noir uses industrial props only
- **WHEN** `propSpecsFor(TILESETS.corroded_noir)` is read
- **THEN** all 8 prop kinds resolve to existing industrial/brutalist GLBs on disk and none reference hand tools (`sledgehammer`, `pipe_wrench`, `screwdriver`, `pliers`, `hatchet`, `jug`)

#### Scenario: Multi-mesh prop GLBs preserve PBR textures
- **WHEN** a prop GLB is loaded via `loadPropModel`
- **THEN** the returned `PropTemplate` carries merged normalized geometry and any available normal/roughness/metalness/emissive maps

### Requirement: Sector I architectural wall differentiation and watertight black ceilings
Sector I tilesets SHALL select distinct scanned CC0 concrete wall surfaces (`ph_extra_ribbed_concrete_wall`, `ph_b7_chipped_concrete`, `ph_b5_concrete_wall_007`, `acg_b6_concrete033`), encode normalized vertical height in wall geometry `aExpose.x`, render restrained brutalist architectural trim per Sector I `wallMode` on vertical faces, and keep all non-walkable ceilings (`Tile.WALL` and `Tile.VOID`) solid unlit `#000000` with full depth write.

#### Scenario: Distinct Sector I wall scans
- **WHEN** wall surfaces are resolved for `projection_sanctuary`, `corroded_noir`, `subdeck_media`, and `cyanotype_vault`
- **THEN** each resolves to a registered CC0 concrete surface in `SURFACES` with at least 4 distinct scans across the four Sector I tilesets

#### Scenario: Watertight black ceilings preserved
- **WHEN** wall geometry is built for any Sector I level
- **THEN** every non-walkable cell (`Tile.WALL` and `Tile.VOID`) receives a flat upward-normal ceiling cap at uniform height and `wallTopTint` is `0x000000`

### Requirement: Sector I layered floor surfaces and secondary landmarks
Floor materials in Sector I SHALL differentiate `Surface.GRATE` (weathered honeycomb steel grating), `Surface.FLOODED` (standing dark rainwater with deterministic rain ripples), and `Surface.CONCRETE`/`Surface.ASPHALT` (wet oil-stained brutalist slabs) without adding draw calls or violating `floor-<setId>` material naming. Sector I zones `corroded_noir`, `subdeck_media`, and `cyanotype_vault` SHALL each register a deterministic secondary brutalist landmark GLB.

#### Scenario: Sector I secondary landmarks exist on disk
- **WHEN** `SECONDARY_LANDMARKS` is inspected for `corroded_noir`, `subdeck_media`, and `cyanotype_vault`
- **THEN** each maps to an existing non-empty `.glb` file in `public/assets/landmarks/`

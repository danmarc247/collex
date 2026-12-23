## Approach

Complete the unfinished work documented in bead `Collex-hw7`: wire the already-fetched Poly Haven CC0 1K WebP texture sets and `src/game/view/level/floor/floorSurfaces.ts` into `floorMaterial.ts`, `floorView.ts`, and `src/game/view/level/index.ts`, and calibrate dark-biome lighting without exceeding the `110` draw-call ceiling in `tests/browser/levelView.browser.test.ts`.

## Applicable Skills and Rules

- `look-and-lighting` & `DESIGN.md` / `MOOD.md` (`ref-05`, `ref-07`, `ref-12`, `ref-18`, `ref-33`, `ref-77`, `anti-01-waving-shader-slop`): Chiaroscuro contrast, scanned PBR normal relief, solid opaque floors, pure `#000000` matte void borders.
- `threejs-webgpu-tsl`: TSL `MeshStandardNodeMaterial`, `texture()`, `normalNode`, WebGL 2 fallback compatibility (`AGENTS.md` Rules 1–2).
- `performance-budgets` & `assets-sourcing`: 1K WebP CC0 Poly Haven assets only, single retained set per level, zero per-frame light-count recompiles (`LightPool` fixed pool size).
- `AGENTS.md` Rule 13: The owner approved the dark reference in decision 22. Its exposure guard applies only to the reference camera. Floor grades still need review.

## Modules Touched

- `src/game/view/level/floor/floorSurfaces.ts`: Already built (`FLOOR_SETS`, `retainFloorSet`, `releaseFloorSet`); add `TILESET_FLOOR` mapping table or host in `floor/tilesetFloor.ts`.
- `src/game/view/level/floor/floorMaterial.ts`: Normalize scanned albedo by `FloorSet.mean` and render optional `honeycomb` / `chalk_cell` / `hairline` surface detail in TSL without extra meshes.
- `src/game/view/level/floor/floorView.ts` & `src/game/view/level/index.ts`: Retain active tileset's `FloorSet`, await `floorSet.ready` in `LevelView.ready`, release on `dispose()`.
- `src/game/view/level/lights/keyLight.ts`, `src/game/view/level/atmosphere/sky.ts`, `src/game/view/level/tuning.ts`: Calibrate dark-biome fill vs key/pool contrast without adding extra shadow-casting lights that break the `110` draw-call limit.

## Trade-offs

- **Avoid extra shadow-casting SpotLight on dark tilesets:** The reverted `Collex-hw7` draft added a hero `SpotLight` and exceeded `110` draw calls (`128 > 110`). Keeping `KeyLight` (directional PCF shadow) + `LightPool` (non-shadow point lights) and tuning hemisphere/environment fill plus radial falloff in TSL or `KeyLight` frustum avoids extra shadow passes while hitting chiaroscuro contrast.
- **One retained `FloorSet` per level:** Rather than splitting floor geometry into extra draw calls per motif, bake `honeycomb` / `chalk_cell` / `hairline` into the single `createFloorMaterial` TSL graph per surface mesh.

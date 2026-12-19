## Why

The `style-refs` visual review (bead `Collex-hw7`) scored floor textures and lighting 2 of 5: `floorMaterial.ts` lerps every regional tileset onto the same tan `concrete_floor` scan, while the directional key light plus hemisphere and environment fill (`0.38` + `0.42 * ambientScale`) wash dark-biome hexes into flat grey instead of the chiaroscuro contrast and scanned surface identity defined in `DESIGN.md` and `mood.md` (`ref-05`, `ref-07`, `ref-12`, `ref-18`, `ref-33`, `ref-77`).

## What Changes

- Wire the 12 scanned CC0 1K Poly Haven / ambientCG texture sets in `src/game/view/level/floor/floorSurfaces.ts` (`ph_painted_concrete`, `ph_hangar_concrete`, `ph_cracked_concrete`, `ph_rusty_metal`, `ph_slate`, `ph_terrazzo`, `ph_rough_concrete`, `ph_white_plaster`, `asphalt`, `ph_concrete_damaged`, `ph_metal_plate`, `ph_antiskid`) via a `TILESET_FLOOR` registry mapping all 21 tilesets to distinct physical surfaces normalized by linear `mean` color.
- Add surface motifs (`honeycomb`, `chalk_cell`, `hairline`) and refcounted GPU loading (`retainFloorSet` / `releaseFloorSet`) so only the active tileset's floor set is resident in VRAM.
- Tune dark-biome chiaroscuro lighting (`KeyLight`, `applyAtmosphere`, focused hero illumination) so unlit hexes drop into deep near-black shadow while normal-mapped wet/dry surfaces catch crisp specular and PCF shadow relief, keeping unwalkable borders `#000000` matte void and `whiteMode` biomes high-key alabaster.
- Enforce `tests/browser/levelView.browser.test.ts` draw-call limits (`<= 110`) and flag `GAME.md` exposure guard vs `ref-12.jpg` darkness for owner sign-off (`AGENTS.md` Rule 13).

## Capabilities

### New Capabilities
- `tileset-dark-floors`: Per-tileset Poly Haven normal-mapped floor surface mapping, refcounted texture loading, chiaroscuro dark-biome lighting, and draw-call budget compliance.

### Modified Capabilities
None.

## Out of scope

- Modifying `src/sim/` level geometry, surface enums, or gameplay visibility rules.
- Bundling 2K/4K textures (all Poly Haven sets remain 1K WebP in `public/assets/textures/`, already fetched and logged in `assets-src/SOURCES.md`).

## Impact

- Code: `src/game/view/level/floor/floorSurfaces.ts` (already created), `src/game/view/level/floor/floorMaterial.ts`, `src/game/view/level/floor/floorView.ts`, `src/game/view/level/lights/keyLight.ts`, `src/game/view/level/atmosphere/sky.ts`, `src/game/view/level/index.ts`, `src/game/view/level/tuning.ts`.
- Assets: 8 Poly Haven CC0 1K WebP sets (24 files, 4.71 MB total) already fetched to `public/assets/textures/` and recorded in `assets-src/manifest.json` and `assets-src/SOURCES.md`.
- Tests to add: `tests/unit/view/floorSurfaces.test.ts`, `tests/browser/floorTileset.browser.test.ts`.

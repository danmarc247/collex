## Why

Amber Dew is meant to be espresso-black resin with honey-gold drops and radial spore heads (`style-refs/NOTES.md`, ref-29). Until now its floor was a brown terrazzo scan under large golden blotches that drifted across it, and its walls were the metal plates of the other foundry Zones. The blotches were as bright as attack warnings and never stood still. Bead: `Collex-kqt`.

## What Changes

- One computed surface set, `forge_amber_resin` (colour, normal, ORM), covers floor and walls of Amber Dew: dark resin with shallow glossy cavities, domed drops of dew and spore heads with fine filaments.
- The drops of the floor give off a little light of their own, taken from the colour map. The drifting blotches are removed, so the floor stands still.
- The scan `ph_terrazzo` had no other use and is removed. Amber Dew no longer loads `ph_metal_plate`.

## Capabilities

### Modified Capabilities
- `tileset-dark-floors`: one added requirement for the resin of Amber Dew.

## Impact

- New: `scripts/lib/surface-forge.mjs` (shared tools for computed surface sets), `scripts/forge-surface-amber-resin.mjs`, three pictures in `public/assets/textures/`, `tests/unit/view/amberResin.test.ts`, Debug → REVIEW `amber-resin`.
- Changed: `SURFACES`, `floorSurfaces.ts` (optional lowest roughness per floor), `floorMaterial.ts`, `wallSurface.ts`, the surface list of Sector II.
- Look only. The simulation is not touched. The golden hazard pools of the Zone keep their own shader.

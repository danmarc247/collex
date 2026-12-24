## Why

Polarized Prism is meant to be ruby crystal and dark glass with turquoise and amber edges (`style-refs/NOTES.md`, ref-38). Until now its floor was a brown rock scan and its walls were ribbed concrete, so only the light was red. Bead: `Collex-dql`.

## What Changes

- One computed surface set, `forge_prism_crystal` (colour, normal, ORM), covers floor and walls of Polarized Prism.
- Single wall faces carry a dim chevron in turquoise with an amber point, from a fourth picture, the mask. It stands still and is never on the floor, where red and amber mean an attack.
- The scan `ph_extra_dark_rock` had no other use and is removed, with the cyan slits and ribs these walls borrowed from Outpost I.

## Capabilities

### Modified Capabilities
- `tileset-dark-floors`: one added requirement for the crystal of Polarized Prism.

## Impact

- New: `scripts/forge-surface-prism-crystal.mjs`, four pictures in `public/assets/textures/`, `tests/unit/view/prismCrystal.test.ts`.
- Changed: `SURFACES` and `loadSurface` (optional emissive map), `placeFiles`, `floorSurfaces.ts`, `wallSurface.ts`, `wallMaterial.ts`, `tilesets.ts`, Debug → REVIEW `prism-crystal`.
- Look only. The simulation is not touched.

## Why

Schematic Vellum and Outpost IV are meant to be white drafting vellum with hairline geometry and crimson and cyan projection arcs (`style-refs/NOTES.md`, ref-28). Until now their floor was a plaster scan and their walls were white tiles, so only the hex seams looked drawn. Bead: `Collex-0ei`.

## What Changes

- One computed surface set, `forge_drafting_vellum` (colour, normal, ORM), covers floor and walls of both places: paper grain, graphite construction lines and a few open crimson and cyan arcs, lightly pressed into the sheet.
- Coloured ink stays a stroke of about 2 cm, never filled and never a ring, so that it cannot be taken for an attack warning.
- The scan `ph_white_plaster` had no other use and is removed.

## Capabilities

### Modified Capabilities
- `tileset-dark-floors`: one added requirement for the vellum of Schematic Vellum and Outpost IV.

## Impact

- New: `scripts/forge-surface-drafting-vellum.mjs`, three pictures in `public/assets/textures/`, `tests/unit/view/draftingVellum.test.ts`, Debug → REVIEW `drafting-vellum`.
- Changed: `SURFACES`, `floorSurfaces.ts`, `wallSurface.ts`, `wallMaterial.ts`, the surface list of Sector IV.
- Look only. The simulation is not touched.

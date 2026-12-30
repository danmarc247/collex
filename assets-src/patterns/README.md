# Surface Pattern Library (`assets-src/patterns/`)

Tiling 1024×1024 neutral-grey surface relief patterns built with local generative tools (Processing, Pure Data, NodeBox, Mercury hg-sdf, KodeLife, and Structure Synth). Unlike the base materials in `assets-src/materials/` (steel, paint, rubber, bone, ceramic), every entry here is an architectural, mechanical, or biomechanical **detail pattern** (ribs, conduits, etched circuits, contour hatching, cracked glaze, woven cable, perforated metal, modular plate layouts).

## Contents per pattern

- `height.webp` — 1024×1024 neutral grey (chroma ≤ 1) seamless height map.
- `normal.webp` — 1024×1024 linear OpenGL (Y-up) unit normal map derived via periodic 3×3 Scharr gradient.
- `roughness.webp` — 1024×1024 neutral grey roughness map (matte recessed cavities, glossier milled crests).
- Source sketch, DSP patch, shader, or EisenScript grammar in the pattern folder.
- Metadata (`tool`, `source`, `seed`, `command`, `licence`, `use`, `zones`) in `patterns.json`.

## Zone discipline

Every pattern is restricted to 3 specific Zones in `patterns.json`, and no two patterns share the same Zone list. All maps are neutral grey so colour always comes from `src/game/view/level/harmony/zonePalettes.ts`.

## Sources

| File or pack | Source | Address | Licence | Added by | Date |
|---|---|---|---|---|---|
| assets-src/patterns/rd_coral_ribs/ | Tiling 1024 px biomechanical reaction-diffusion relief (`height`, `normal`, `roughness`) from `rd_coral_ribs.pde`, Processing 4.5.8 + `scripts/media/pattern-pbr.mjs` | local (Processing) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/plotter_contour_hatch/ | Tiling 1024 px contour hatching relief (`height`, `normal`, `roughness`) from `plotter_contour_hatch.pde`, Processing 4.5.8 + `scripts/media/pattern-pbr.mjs` | local (Processing) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/diff_growth_seams/ | Tiling 1024 px cracked glaze stress-fracture relief (`height`, `normal`, `roughness`) from `diff_growth_seams.pde`, Processing 4.5.8 + `scripts/media/pattern-pbr.mjs` | local (Processing) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/pd_chladni_plates/ | Tiling 1024 px Chladni standing-wave plate relief (`height`, `normal`, `roughness`) from `pd_chladni_plates.pd`, Pure Data 0.56.2 + `scripts/media/pattern-pbr.mjs` | local (Pure Data) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/pd_fm_conduits/ | Tiling 1024 px FM sideband and feedback-delay conduit relief (`height`, `normal`, `roughness`) from `pd_fm_conduits.pd`, Pure Data 0.56.2 + `scripts/media/pattern-pbr.mjs` | local (Pure Data) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/pd_phase_lattice/ | Tiling 1024 px Chebyshev phase-portrait lattice relief (`height`, `normal`, `roughness`) from `pd_phase_lattice.pd`, Pure Data 0.56.2 + `scripts/media/pattern-pbr.mjs` | local (Pure Data) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/nb_plotted_fields/ | Tiling 1024 px plotted schematic panel relief (`height`, `normal`, `roughness`) from `PlottedFields.java`, NodeBox 3.2.0 + `scripts/media/pattern-pbr.mjs` | local (NodeBox) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/nb_woven_cables/ | Tiling 1024 px woven braided cable relief (`height`, `normal`, `roughness`) from `WovenCables.java`, NodeBox 3.2.0 + `scripts/media/pattern-pbr.mjs` | local (NodeBox) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/hgsdf_milled_ribs/ | Tiling 1024 px biomechanical milled ribs relief (`height`, `normal`, `roughness`) from `hgsdf_milled_ribs.glsl`, Mercury hg-sdf (MIT) + `scripts/media/pattern-pbr.mjs` | local (hg-sdf) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/hgsdf_perforated_plate/ | Tiling 1024 px perforated milled grille relief (`height`, `normal`, `roughness`) from `hgsdf_perforated_plate.glsl`, Mercury hg-sdf (MIT) + `scripts/media/pattern-pbr.mjs` | local (hg-sdf) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/kodelife_etched_circuits/ | Tiling 1024 px etched circuit trace relief (`height`, `normal`, `roughness`) from `kodelife_etched_circuits.frag`, KodeLife 1.3.1 + `scripts/media/pattern-pbr.mjs` | local (KodeLife) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/kodelife_biomech_weave/ | Tiling 1024 px biomechanical conduit weave relief (`height`, `normal`, `roughness`) from `kodelife_biomech_weave.frag`, KodeLife 1.3.1 + `scripts/media/pattern-pbr.mjs` | local (KodeLife) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |
| assets-src/patterns/ssynth_plate_grammar/ | Tiling 1024 px grammar-grown modular plate relief (`height`, `normal`, `roughness`) from `ssynth_plate_grammar.es`, Structure Synth (`eisenmesh`) + `scripts/media/obj-to-height.py` + `scripts/media/pattern-pbr.mjs` | local (Structure Synth) | AGPL-3.0 (project original) | media-patterns | 2026-12-30 |

## Regeneration & verification

- PBR conversion, packing and review contact sheets: `node scripts/media/pattern-pbr.mjs`
- Automated library checks: `npx vitest run tests/unit/content/patternLibrary.test.ts`

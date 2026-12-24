## Approach

Replace the single shared `rorschach_boss` silhouette and 3-move boss loop with a modular 6-archetype boss system grounded in `DESIGN.md` and `MOOD.md` (`ref-55`–`ref-60`, `ref-65`–`ref-66`), plus a dedicated monumental landmark builder for the Sector V Finale (`ref-71.jpg`) layered atop `createTakramAtmosphere`.

## Applicable Skills and Rules

- `game-systems` & `AGENTS.md` Rules 4–5: End Boss multi-phase attack selection (cleave sweeps, halo charge, piercing lance beams, branching ground fissures) runs purely in `src/sim/` at deterministic `1/60 s` steps using `SimRng` — zero `Math.random()` or Three.js imports.
- `threejs-webgpu-tsl` & `content-standards`: Shared cached `BufferGeometry` + `MeshStandardNodeMaterial` per boss archetype (`<= 8k` triangles, `<= 2` materials per boss), TSL vertex/emissive accents, WebGL 2 fallback compatible (`AGENTS.md` Rules 1–2).
- `look-and-lighting`: `ref-71.jpg` Finale daylight as a backdrop (owner, 2026-12-23): the dark floor, its lamps and the sun of `createTakramAtmosphere` stay as they are.

## Modules Touched

- `src/sim/enemies/ecology.ts`: Expand boss `VisualArchetype` union with the 6 archetypes (`sovereign_ochre`, `leviathan_cobalt`, `dreadnought_chrome`, `colossus_volt`, `wraith_masked`, `sovereign_pale`) and assign across Sectors I–V.
- `src/sim/tuning.ts`, `src/sim/systems/ai.ts`, `src/sim/systems/combat.ts`: Deterministic End Boss 4-pattern attack cycle, lance projectile / fissure hitboxes, and telegraph durations.
- `src/game/view/actors/enemyMesh.ts`, `src/game/view/actors/ornaments.ts`, `src/game/view/actors/rematerial.ts`: Cached procedural geometry and TSL material presets for all 6 boss archetypes plus `ref-65` End Boss detailing.
- `src/game/view/fx/telegraphs.ts`: Multi-ribbon cleave, concentric halo ring, lance line, and branching fissure telegraph visuals.
- `src/game/view/level/finaleHall/`: the daylight backdrop of the last arena. `layout.ts` holds its measures, `slabGeometry.ts` the slabs with their openings, `hallMaterials.ts` the painted concrete and view, `sink.ts` lowers what stands between camera and floor. The wall there is drawn as a 0.5 m curb, but casts its old shadow.

## Trade-offs

- **Procedural shared-geo boss kits vs bespoke rigged GLBs:** Building the 6 archetypes from cached `GeoBuilder` sub-assemblies attached to the existing `CharacterRig` keeps download size near zero, avoids per-boss asset fetch stalls, and guarantees `< 8k` triangle budgets per boss.
- **A painted backdrop instead of a lit hall:** water channels and bands of sunlight on the floor (`ref-71.jpg`) would lie under the attack marks and weaken them, so they are left out. Slabs and view are unlit, one mesh each, and add two draw calls.
- **Openings low behind the wall line:** the camera looks down at 50 degrees and never sees the horizon. The view therefore hangs close behind the slabs, with its shore line where the camera looks through the openings.

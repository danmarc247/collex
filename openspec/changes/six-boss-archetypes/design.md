## Approach

Replace the single shared `rorschach_boss` silhouette and 3-move boss loop with a modular 6-archetype boss system grounded in `DESIGN.md` and `mood.md` (`ref-55`–`ref-60`, `ref-65`–`ref-66`), plus a dedicated monumental landmark builder for the Installment V Finale (`ref-71.jpg`) layered atop `createTakramAtmosphere`.

## Applicable Skills and Rules

- `game-systems` & `AGENTS.md` Rules 4–5: End Boss multi-phase attack selection (cleave sweeps, halo charge, piercing lance beams, branching ground fissures) runs purely in `src/sim/` at deterministic `1/60 s` steps using `SimRng` — zero `Math.random()` or Three.js imports.
- `threejs-webgpu-tsl` & `content-standards`: Shared cached `BufferGeometry` + `MeshStandardNodeMaterial` per boss archetype (`<= 8k` triangles, `<= 2` materials per boss), TSL vertex/emissive accents, WebGL 2 fallback compatible (`AGENTS.md` Rules 1–2).
- `look-and-lighting`: `ref-71.jpg` Finale daylight directional sun (`createTakramAtmosphere`), concentric crimson-rimmed monolith apertures, geometric water channel reflections, and tier-compliant draw calls.

## Modules Touched

- `src/sim/enemies/ecology.ts`: Expand boss `VisualArchetype` union with the 6 archetypes (`sovereign_ochre`, `leviathan_cobalt`, `dreadnought_chrome`, `colossus_volt`, `wraith_masked`, `sovereign_pale`) and assign across Installments I–V.
- `src/sim/tuning.ts`, `src/sim/systems/ai.ts`, `src/sim/systems/combat.ts`: Deterministic End Boss 4-pattern attack cycle, lance projectile / fissure hitboxes, and telegraph durations.
- `src/game/view/actors/enemyMesh.ts`, `src/game/view/actors/ornaments.ts`, `src/game/view/actors/rematerial.ts`: Cached procedural geometry and TSL material presets for all 6 boss archetypes plus `ref-65` End Boss detailing.
- `src/game/view/fx/telegraphs.ts`: Multi-ribbon cleave, concentric halo ring, lance line, and branching fissure telegraph visuals.
- `src/game/view/level/atmosphere/takramAtmosphere.ts` & `src/game/view/level/props/`: `ref-71.jpg` split-monolith architectural landmark, crimson circular cutouts, water channels, and daylight sky backdrop for `wet_room_finale`.

## Trade-offs

- **Procedural shared-geo boss kits vs bespoke rigged GLBs:** Building the 6 archetypes from cached `GeoBuilder` sub-assemblies attached to the existing `CharacterRig` keeps download size near zero, avoids per-boss asset fetch stalls, and guarantees `< 8k` triangle budgets per boss.
- **Instanced / merged Finale monoliths:** Merging static split-monolith geometry and horizon planes keeps the `ref-71.jpg` Finale chamber within the `mid` (`300`) and `high` (`600`) draw-call ceilings.

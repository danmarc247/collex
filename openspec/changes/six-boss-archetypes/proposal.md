## Why

Currently every Installment and Zone boss in `src/sim/enemies/ecology.ts` reuses one visual archetype (`rorschach_boss`) and one three-move attack loop, and the Installment V Finale tileset (`wet_room_finale`) provides only a directional daylight light (`takramAtmosphere.ts`) without its monumental split-monolith chamber (`mood.md` `ref-71.jpg`). Implementing the 6 Installment Boss archetypes (`ref-55`–`ref-60`), the End Boss (`ref-65`, `ref-66`) multi-phase combat pattern, and the sunlit split-monolith Finale chamber delivers the visual and tactical climax defined in `DESIGN.md` and `mood.md`.

## What Changes

- Expand `VisualArchetype` in `src/sim/enemies/ecology.ts` and shared-geometry builders in `src/game/view/actors/` to support all **6 Installment Boss archetypes** (`ref-55`–`ref-60`), mapping every Zone and Installment boss in `TILESET_ECOLOGIES` to its assigned archetype while preserving shared-geometry / shared-material GPU budgets (`<= 8k` triangles / `<= 2` materials per non-hero character).
- Add the **End Boss (`ref-65`, `ref-66`)** apex silhouette (dark-chrome biomechanical colossus with crimson pinpoint optics and cyan flare crest) and deterministic fixed-step (`1/60 s`) multi-phase telegraph sequence in `src/sim/`: multi-ribbon wide cleave arcs, concentric geometric halo charge rings, piercing high-velocity lance beams, and branching ground lightning fissures.
- Build the **Sunlit Split-Monolith Finale (`ref-71.jpg`)** landmark environment for the Installment V Finale tileset: towering concrete split monoliths with concentric crimson-rimmed circular cutouts opening onto daylight sky, calm water channels, green horizon, aerial silhouettes, and concentric sunlight bands integrated with `createTakramAtmosphere`.

## Capabilities

### New Capabilities
- `six-boss-archetypes`: Distinct 3D silhouettes and materials for the 6 Installment Boss archetypes (`ref-55`–`ref-60`), deterministic End Boss multi-phase telegraph patterns (`ref-65`–`ref-66`), and the sunlit split-monolith Finale chamber (`ref-71`).

### Modified Capabilities
None (`as-built-baseline/enemy-ecology` stays intact; this change upgrades boss archetypes, End Boss combat patterns, and the Finale landmark).

## Out of scope

- Replacing non-boss standard enemies (`standin`, `runner`, `enforcer`, `heretic`, `drone`) already covered by `enemy-ecology`.
- Adding music tracks or external commercial 3D boss meshes (`GAME.md` / `AGENTS.md` Rule 6–7).

## Impact

- Code: `src/sim/enemies/ecology.ts`, `src/sim/tuning.ts`, `src/sim/systems/ai.ts`, `src/sim/systems/combat.ts`, `src/game/view/actors/enemyMesh.ts`, `src/game/view/actors/ornaments.ts`, `src/game/view/actors/rematerial.ts`, `src/game/view/fx/telegraphs.ts`, `src/game/view/level/atmosphere/takramAtmosphere.ts`, `src/game/view/level/props/` (Finale split-monolith landmark).
- No new packages, no external assets (procedural TSL + shared `GeoBuilder` geometry).
- Tests to add: `tests/unit/sim/bossArchetypes.test.ts`, `tests/browser/bossArchetypes.browser.test.ts`, `tests/browser/finaleMonolith.browser.test.ts`.

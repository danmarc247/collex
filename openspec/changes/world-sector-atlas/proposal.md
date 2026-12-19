## Why

Players need seamless spatial orientation at three scales: immediate combat surroundings, explored hex-sector layout, and campaign-wide progression across Sector Zero's 5 Installments, 5 Outpost hubs, and 16 combat Zones. While the circular radar, `[M]` fog-of-war map, and `[N]` World Sector Atlas UI were built separately, the Navigation Map Triad needs one unified contract, mutual-exclusion / shortcut polish, and dedicated browser tests.

## What Changes

- Formalize the **Navigation Map Triad** across three coordinated HUD views:
  1. **Circular Radar Mini-Map** (always-on top-right HUD, 60-tick compass ring, FOV sight cone, off-radar pings, waypoint rim arrow).
  2. **Local Fog-of-War Hex Map (`[M]`)** (fitted panel with 4 zoom steps, pan, legend, and HUD-only waypoint placement).
  3. **World Sector Atlas (`[N]`)** (`src/game/hud/worldMap.ts`) displaying all 5 Installments, 5 Outpost hubs, and 16 Zones with primary accent swatches, `NOIR` / `HIGH-KEY` / `FINALE` tags, Sector Boss labels, floor pattern modes, active-sector highlight, and 1-click deployment.
- Complete triad integration: close the `[M]` Local Map automatically when `[N]` opens the World Sector Atlas, add an accessible `[ATLAS N]` button in the minimap corner/overlay header, and add dedicated unit and browser tests for all 5 Installments / 5 Outposts / 16 Zones and triad coordination.

## Capabilities

### New Capabilities
- `world-sector-atlas`: Navigation Map Triad coordination, 5-Installment / 5-Outpost / 16-Zone World Sector Atlas presentation, active sector tracking, and 1-click sector deployment.

### Modified Capabilities
None (`minimap-plus` and `as-built-baseline/world-map` remain intact; this change defines the unified triad and remaining integration).

## Out of scope

- Changing simulation level generation, save-format progression locks, or adding an in-world quest objective marker (out of scope per `minimap-plus`).
- Editing `src/sim/` travel rules beyond existing URL parameter deployment (`?scene=<id>&tileset=<id>`).

## Impact

- Code: `src/game/hud/worldMap.ts`, `src/game/hud/index.ts`, `src/game/hud/minimap.ts`, `src/game/hud/minimap/overlay.ts`, `src/game/hud/hud.css`, `src/game/view/level/tilesets.ts`, `src/sim/enemies/ecology.ts`.
- No new packages, no new assets.
- Tests to add: `tests/unit/hud/worldAtlas.test.ts`, `tests/browser/worldAtlas.browser.test.ts`.

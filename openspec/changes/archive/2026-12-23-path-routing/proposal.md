## Why

Bead Collex-meq: `src/game/view/level/index.ts` builds a `three-pathfinding` navmesh on every level load (`createNavPathfinder` in `src/engine/navigation/pathfinder.ts`) and calls only `dispose()` on it; `findPath` has no caller. The bead asks to use it for click-to-move around walls and a minimap waypoint, or to remove the build.

Finding: click-to-move around walls already works, and it works in the simulation. `src/sim/systems/player.ts` (`clickDirection`) fills a hex flow field toward the goal cell (`fillField`, cost limit `NAV.maxCost * 8` = 960, so up to 480 steps) and descends it; the rule is in `gameplay-rulebook/player-movement` and the field in `as-built-baseline/navigation`. The navmesh is a second, render-side routing system that the sim cannot use (AGENTS.md rules 4 and 5: the sim is deterministic and imports no `three`), so it would be a source of truth that disagrees with the one that moves the player. What is missing is only the part the owner can see: a drawn route.

`minimap-plus` already specs a waypoint as a HUD marker that "does not move the player", and lists the path request as out of scope. This change specs the remainder.

## What Changes

- Decision (see `design.md`): remove the navmesh build, `pathfinder.ts` and the `three-pathfinding` package; route with the sim's hex flow field.
- A pure sim query `routeBetween(nav, field, x, z)` returns the route as a short list of waypoints: cells walked down the field, then reduced by string-pulling over a walkable-line test. It is deterministic, imports no `three`, and never changes game state.
- The minimap overlay and the radar draw a dashed route line from the player to the waypoint set by `minimap-plus`.
- Optional, owner decision: a "travel to waypoint" command that hands the waypoint to the existing `Actions.moveTo`, with safety stops.
- Cost: one field fill per waypoint change, one descent per 250 ms, both with step budgets stated below.

## Capabilities

### New Capabilities
- `route-query`: the route query, smoothing, the minimap route line, travel to waypoint, removal of the unused navmesh, cost budgets.

### Modified Capabilities

None in `openspec/specs/`. On archive, the requirement "Moving the player to the waypoint" listed as out of scope in `minimap-plus` is answered here.

## Impact

- Code: `src/sim/nav.ts` or new `src/sim/route.ts` (query), `src/game/hud/minimap/` (route layer, waypoint), `src/game/game.ts` (optional travel intent).
- Removed: `src/engine/navigation/pathfinder.ts`, its call in `src/game/view/level/index.ts`, the registry rows in `src/engine/libraryRegistry.ts`, `src/game/hud/debug/librarySamples.ts` and `atlasTabs.ts`, and `three-pathfinding` in `package.json`.
- Tests: `tests/unit/sim/route.test.ts`, `tests/unit/sim/determinism.test.ts` (unchanged hash), `tests/browser/minimapRoute.browser.test.ts`.
- No simulation state change from the query; the optional travel command only sets an existing action. Look change (a new line on the minimap): owner sign-off.

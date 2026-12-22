## Decision: use the navmesh or remove it

| | Use `three-pathfinding` | Remove it, use the hex flow field (proposed) |
|---|---|---|
| Where it lives | render side (`three`), cannot be called by the sim | `src/sim`, pure, no `three` |
| Agrees with real movement | no: polygons from floor meshes ignore solid props that block cells, and ignore the 0.45 m arrival rule | yes: same `walk` grid the player and enemies use |
| Deterministic per seed and input list | not guaranteed (float merge of meshes) | yes (integer costs) |
| Cost per level load | merge of all floor geometry and zone build (to be measured, task 1.1) | none |
| Bundle | package and its code | smaller |
| Smooth paths | funnel smoothing built in | string-pulling over the hex grid (spec below) |

Proposed: remove. A route line drawn from a different system than the one that walks the player would show a path the player does not take.

## Why string-pulling over the hex grid

Walking straight down the field gives a zigzag of 60 degree turns, which looks like a staircase on the minimap. Keeping only the corners that are needed (a waypoint is dropped when the walkable-line test passes from the previous kept point to the one after it) gives the same route length within one cell and 3 to 8 points for a typical corridor.

The test is not `lineOfSight`: that one lets solid props through ("Solid props SHALL NOT block it" in `as-built-baseline/navigation`), but props block walking. A new `walkableLine` samples the segment every 0.279 m and requires every sampled cell to be walkable.

## Travel to waypoint

The owner approved dashed routes and optional travel on 2026-12-22. TRAVEL follows normal click movement. Thirty horizontal hexes span about 32.2 m. At 7.8 m/s the original 160-step example left 11.48 m to go. The straight-floor test allows 260 steps including acceleration, while retaining the normal speed and 0.45 m arrival radius.

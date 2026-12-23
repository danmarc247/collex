# Verification: `hub-maps`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same hub for every seed | `tests/unit/level/hubs.test.ts` | Collex-hubs.1 | Vitest passed 2026-12-22 |
| Five different layouts | `tests/unit/level/hubs.test.ts` | Collex-hubs.2 | Vitest passed 2026-12-22 |
| Size | `tests/unit/level/hubs.test.ts` | Collex-hubs.3 | vitest 27/27 pass (suite passed 2026-12-22) |
| Map and tileset agree | `tests/unit/level/hubs.test.ts` | Collex-hubs.4 | vitest 27/27 pass (suite passed 2026-12-22) |
| New game | `tests/unit/level/hubs.test.ts` | Collex-hubs.5 | vitest 27/27 pass (suite passed 2026-12-22) |
| Later sector | `tests/unit/level/hubs.test.ts` | Collex-hubs.6 | Vitest passed 2026-12-22 |
| Loading a save | `tests/unit/level/hubs.test.ts` | Collex-hubs.7 | Vitest passed 2026-12-22 |
| Replaying a zone opens nothing | `tests/unit/sim/sector1Gate.test.ts` | Collex-r6ml | vitest 6/6 pass, 2026-12-21 |
| Old save keeps its outposts | `tests/unit/sim/sector1Gate.test.ts` | Collex-r6ml | vitest 6/6 pass, 2026-12-21 |
| Forced sector for review | `tests/unit/level/hubs.test.ts` | Collex-hubs.8 | vitest 27/27 pass (suite passed 2026-12-22) |
| Hub named on arrival | `tests/unit/level/hubs.test.ts` | Collex-hubs.9 | Vitest passed 2026-12-22 |
| All floor reachable | `tests/unit/level/hubs.test.ts` | Collex-hubs.10 | vitest 27/27 pass (suite passed 2026-12-22) |
| No enemies | `tests/unit/level/hubs.test.ts` | Collex-hubs.11 | vitest 27/27 pass (suite passed 2026-12-22) |
| Seven stations | `tests/unit/level/hubs.test.ts` | Collex-hubs.12 | vitest 27/27 pass (suite passed 2026-12-22) |
| Room to stand | `tests/unit/level/hubs.test.ts` | Collex-hubs.13 | vitest 27/27 pass (suite passed 2026-12-22) |
| Stations are lit | `tests/unit/level/hubs.test.ts` | Collex-hubs.14 | vitest 27/27 pass (suite passed 2026-12-22) |
| Sanctuary is not an office | `tests/unit/level/hubs.test.ts` | Collex-hubs.15 | Vitest passed 2026-12-22 |

## Integration on 23 December 2026

At `64803fe1`, 45 tests passed across `tests/unit/level/hubs.test.ts`,
`tests/unit/sim/sector1Gate.test.ts` and `tests/unit/engine/hubLandmarks.test.ts`.
All five layouts have reachable floors, no enemy spawns, seven lit stations
and distinct deterministic maps. Explicit depth, default return, old saves
and repeated exits were exercised. The loading scenario describes entry
into a hub. The separate save-recovery rule resumes unfinished floors.
Collex-qy1a records the owner's visual approval on 22 December.

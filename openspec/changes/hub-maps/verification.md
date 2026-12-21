# Verification: `hub-maps`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Same hub for every seed | `tests/unit/level/hubs.test.ts` | Collex-hubs.1 | vitest 27/27 pass |
| Five different layouts | `tests/unit/level/hubs.test.ts` | Collex-hubs.2 | vitest 27/27 pass |
| Size | `tests/unit/level/hubs.test.ts` | Collex-hubs.3 | vitest 27/27 pass |
| Map and tileset agree | `tests/unit/level/hubs.test.ts` | Collex-hubs.4 | vitest 27/27 pass |
| New game | `tests/unit/level/hubs.test.ts` | Collex-hubs.5 | vitest 27/27 pass |
| Later sector | `tests/unit/level/hubs.test.ts` | Collex-hubs.6 | vitest 27/27 pass |
| Loading a save | `tests/unit/level/hubs.test.ts` | Collex-hubs.7 | vitest 27/27 pass |
| Replaying a zone opens nothing | `tests/unit/sim/sector1Gate.test.ts` | Collex-r6ml | vitest 6/6 pass, 2026-12-21 |
| Old save keeps its outposts | `tests/unit/sim/sector1Gate.test.ts` | Collex-r6ml | vitest 6/6 pass, 2026-12-21 |
| Forced sector for review | `tests/unit/level/hubs.test.ts` | Collex-hubs.8 | vitest 27/27 pass |
| Hub named on arrival | `tests/unit/level/hubs.test.ts` | Collex-hubs.9 | vitest 27/27 pass |
| All floor reachable | `tests/unit/level/hubs.test.ts` | Collex-hubs.10 | vitest 27/27 pass |
| No enemies | `tests/unit/level/hubs.test.ts` | Collex-hubs.11 | vitest 27/27 pass |
| Seven stations | `tests/unit/level/hubs.test.ts` | Collex-hubs.12 | vitest 27/27 pass |
| Room to stand | `tests/unit/level/hubs.test.ts` | Collex-hubs.13 | vitest 27/27 pass |
| Stations are lit | `tests/unit/level/hubs.test.ts` | Collex-hubs.14 | vitest 27/27 pass |
| Sanctuary is not an office | `tests/unit/level/hubs.test.ts` | Collex-hubs.15 | vitest 27/27 pass |

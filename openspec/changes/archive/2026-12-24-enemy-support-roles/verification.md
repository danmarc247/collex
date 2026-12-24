# Verification for enemy-support-roles

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Shot from the front | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.8 | Vitest passed 2026-12-24 |
| Shot from behind | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.8 | Vitest passed 2026-12-24 |
| Broken guard | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.8 | Vitest passed 2026-12-24 |
| Repair | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.9 | Vitest passed 2026-12-24 |
| Interrupted | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.9 | Vitest passed 2026-12-24 |
| Stopped in time | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.9 | Vitest passed 2026-12-24 |
| Called enemies pay nothing | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.9 | Vitest passed 2026-12-24 |
| Limit | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.9 | Vitest passed 2026-12-24 |
| Behind a wall | `tests/unit/sim/supportRoles.test.ts` | Collex-hbji.8 | Vitest passed 2026-12-24 |
| Zone 1 stays simple | `tests/unit/level/supportRoles.test.ts`, `supportRolesLateZones.test.ts` | Collex-hbji.10 | Vitest passed 2026-12-24 |
| One new role per Zone | `tests/unit/level/supportRoles.test.ts`, `supportRolesLateZones.test.ts` | Collex-hbji.10 | Vitest passed 2026-12-24 |
| Pack limit | `tests/unit/level/supportRoles.test.ts`, `supportRolesLateZones.test.ts` | Collex-hbji.10 | Vitest passed 2026-12-24 |
| Four shapes | `tests/browser/supportRoles.browser.test.ts` | Collex-hbji.7 | Vitest passed 2026-12-24 |
| Still marks | `tests/unit/fx/supportMarks.test.ts` | Collex-hbji.7 | Vitest passed 2026-12-24 |

Each role also has a jump under Debug → REVIEW: `support-roles`. Accepted for now without the look of the owner (2026-12-24).

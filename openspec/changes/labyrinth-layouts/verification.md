# Verification for labyrinth-layouts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Other streams unchanged | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Same seed, same level | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Levels stay valid | `tests/unit/level/labyrinth.test.ts` and `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Reserved chambers untouched | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Lanes and centre stay floor | `tests/unit/level/labyrinth.test.ts` and `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Deterministic mask | `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |

Owner review 10 on 23 December 2026 — Review again. Add cover and props in the middle while retaining passable paths and campaign completion.

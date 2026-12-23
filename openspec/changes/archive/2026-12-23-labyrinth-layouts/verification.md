# Verification for labyrinth-layouts

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Other streams unchanged | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Same seed, same level | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Levels stay valid | `tests/unit/level/labyrinth.test.ts` and `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Reserved chambers untouched | `tests/unit/level/labyrinth.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Lanes and centre stay floor | `tests/unit/level/labyrinth.test.ts` and `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Deterministic mask | `tests/unit/level/rotCaves.test.ts` | Collex-atl | Vitest passed 2026-12-22 |
| Room with space for cover | `tests/unit/level/caveCover.test.ts` and `tests/unit/game/reviewJumps.test.ts` | Collex-atl.5 | PASS 2026-12-23 at 59ea43e0 · Seed 3, room 33, paired cover and unobstructed centre. |

Owner review 10 on 23 December 2026 — Review again. Add cover and props in the middle while retaining passable paths and campaign completion.

[Revised WebGL 2 chamber](../../../../docs/engineering/media/decisions/cave-cover.png) and [original](../../../../docs/engineering/media/decisions/cave.png). Open Debug → REVIEW → #10. Only rooms budgeted for at least three islands qualify. The earlier unconstrained trial failed the White Void density check. The revised pass passed 198 checks with one measurement skipped, including 80 matched density layouts and 40 connected cave rolls. Compared against 206f6350, only the Stacks seed 7 floor 1 golden changed. Its tiles and exits are identical. Props increased from 355 to 376, and lighting and spawns changed with occupancy. No other golden changed.

Campaign check on 23 December at `59ea43e0`. The unassisted seed 7 rifle run completed all 15 Zones, four repeats and the Wet Room finale. One Corroded Noir death and no navigation timeouts. This checks one complete route. Owner decision 10 stays open.

At `4441a529` on 23 December, Collex-w8hb moved cover placement after lighting and enemy placement and protected the two rings around enemy spawns. The seed 7 Stacks floor 1 comparison now differs only by 19 appended props (355 to 374). The cave regression compares the full light, spawn and original prop arrays with the pass disabled. Both rarity suites and all level suites passed (227 tests, one opt-in skip), followed by the new paired test. The linked WebGL 2 chamber capture is from this revision.

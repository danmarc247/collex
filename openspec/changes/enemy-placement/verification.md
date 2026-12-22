# Verification for enemy-placement

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Density in range | `tests/unit/level/campaignDensity.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Same seed, same population | `tests/unit/level/level.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Species match the sector roster | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Boss room pack | `tests/unit/level/placement.test.ts` | Collex-6jn | PASS 2026-12-22 at ff20b4c0 — Across the seeded Foundry sample the first pack filled the boss room with one elite Understudy of the roster boss species and three or four enforcer or stand-in escorts |
| Elite room pack | `tests/unit/level/placement.test.ts`, `tests/unit/level/crampedElite.test.ts` | Collex-6jn | PASS 2026-12-22 at ff20b4c0 — Tenement and Stacks first packs had one or two roster elites and at least four non-elite escorts. The generator rejected a room with only four cells before placing any enemies |
| Pack size ranges | `tests/unit/level/placement.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Checked role ranges for six formations, swarm caps and generated pack sizes. |
| Elite leaders | `tests/unit/level/placement.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Checked 24 room draws at each of six depths for guard intervals of four, three and two. |
| Placement rules | `tests/unit/level/placement.test.ts` | Collex-7tlk | PASS 2026-12-22 at 20b3ba1f — Checked final positions for 12 m separation from the start, no clear sight below 20 m, start-room exclusion, reachable free hexes and 2 m between packs. |
| Floors | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Roster size per tileset | `tests/unit/ecology.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Spawner reads the registry | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Tileset ids | `tests/unit/level/placement.test.ts` | Collex-6jn | PASS 2026-12-22 at ff20b4c0 — The ecology registry matched the exact set of 16 tileset keys including wet_room_finale |
| Stacks steps | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Counts inside the curve | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Deeper floors are denser | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 at 80c6db36 — Deeper floors are denser (median over seeds 1 to 20, up to the MAX_SPAWNS cap) |
| Every campaign zone stays in range | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Packs keep their size | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Route stays guarded | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Endless play is separate | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Second half is busier | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Safe radius | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 at 80c6db36 — Safe radius (and nothing in sight within 20 m) |
| Out of view | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Reachable, free and apart | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Pack sizes stay readable near the surface | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Runners never alone | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Swarm size by step | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Escorts around the elite | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Elite share | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Ranged behind the front | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Route is guarded | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Corridor blockers | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Exit watch | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Large chambers hold spaced packs | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Capacity per room | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Same tileset as the view | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Species from the roster | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Tiers by role | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Swarm and heavy health | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |
| Layout unchanged | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 at 80c6db36 — Layout unchanged (hashes pinned before the placement change) |
| Same seed, same spawns | `tests/unit/level/placement.test.ts` | Collex-6jn | Vitest passed 2026-12-22 |

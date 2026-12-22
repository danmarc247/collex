# Verification for path-routing

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| No navmesh on level load | `tests/unit/sim/nav.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ed87d726 — levels build a walk grid without a navmesh zone or pathfinding dependency |
| Click-to-move unchanged | `tests/unit/sim/routeMovement.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Click-to-move unchanged |
| Open floor, straight line | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Open floor, straight line |
| Wall detour | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Wall detour |
| Unreachable | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Unreachable |
| Pure | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Pure |
| Corner kept | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Corner kept |
| Prop in the way | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Prop in the way and broken prop opens the line |
| Broken prop opens the line | `tests/unit/sim/route.test.ts` | Collex-nnr | Vitest passed 2026-12-22 at ab608ab3 — Prop in the way and broken prop opens the line |
| Waypoint set once | `tests/unit/hud/waypointRoute.test.ts`, `tests/browser/minimapRoute.browser.test.ts` | Collex-nnr | PASS 2026-12-22 at c77dfbbd — Vitest observed one fill and three descents over 40 walking ticks. A changed walkability snapshot reopened a sealed route immediately. |
| Two goals in a step | `tests/unit/hud/waypointRoute.test.ts`, `tests/browser/minimapRoute.browser.test.ts` | Collex-nnr | PASS 2026-12-22 at c77dfbbd — Two pins before one HUD update filled only the second cell. Chromium followed the last pin around a wall 40 cells away. |
| Largest grid | `tests/bench/route.bench.ts` | Collex-nnr | Pending reference-machine medians |
| Line to a waypoint | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Unreachable waypoint | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Cleared | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Move field untouched | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Travel and arrive | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Enemy wakes | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |
| Too far | Planned check in `tests/unit/sim/nav.test.ts` | Collex-nnr | Pending |

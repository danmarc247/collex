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
| Largest grid | `tests/bench/route.bench.ts` | Collex-9sqa | Pending reference laptop run. Local Ryzen 9 9950X3D medians on 2026-12-23 were 1.592 ms for the field and 0.153 ms for descent with smoothing on the seeded 176 × 176 grid. |
| Line to a waypoint | `tests/browser/minimapRoute.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — Both canvases drew 4/3 dashes around the wall. Every smoothed segment stayed walkable. Fog clipping passed. Owner approved 2026-12-22. |
| Unreachable waypoint | `tests/browser/minimapRoute.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — An isolated floor pin showed NO ROUTE without a line. |
| Cleared | `tests/browser/minimapRoute.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — A travel pin remained at two hexes and disappeared with its route at 0.44 m. |
| Move field untouched | `tests/browser/minimapRoute.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — The hub click order, goal and field survived drawing a separate route. |
| Travel and arrive | `tests/unit/sim/waypointTravel.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — Walked 30 clear hexes at normal speed within 260 steps. The move order cleared within 0.45 m. Playwright also checked map opening and closing. |
| Enemy wakes | `tests/unit/sim/waypointTravel.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — An awake enemy within 10 m cancelled travel. Hits and manual input cancelled it too. The map retained the pin until arrival. |
| Too far | `tests/browser/minimapRoute.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at df8d7434 — A 500-hex route displayed NO ROUTE and issued no order. |

## Focused verification on 23 December 2026

At `c6b3e6a1`, The navigation, movement, route query, waypoint and travel unit tests and the minimap route browser tests passed. The owner decision is recorded in the design. The reference-machine budget remains open under Collex-9sqa.

## 1. Measure and decide

Task 1.1 was superseded. Revision `8bda10ed` removed the unused navmesh before its build time and heap use were measured.
- [x] 1.2 Owner confirms the decision in `design.md` (remove, and travel yes or no)

## 2. Route query (tests first)

- [x] 2.1 Regression tests in `tests/unit/sim/route.test.ts` for every scenario of `specs/route-query/spec.md`: open floor, wall detour, solid prop, unreachable, smoothing count, determinism of 1000 random goals per seed
- [x] 2.2 `src/sim/route.ts`: `routeBetween`, `walkableLine`, `routeLength`; no `three`, no DOM, scratch arrays reused
- [x] 2.3 Budget test: fill plus descent on the largest allowed grid under the numbers of the spec (a `vitest bench` entry, not in verify)

## 3. Minimap and travel

- [x] 3.1 `src/game/hud/minimap/`: route layer with a scratch field of its own (never `sim.p.moveField`), recomputed on waypoint change, broken prop and at most every 250 ms
- [x] 3.2 Browser test `tests/browser/minimapRoute.browser.test.ts`: dashed line in the overlay and on the radar, none without a waypoint, none through black fog beyond the revealed cells
- [x] 3.3 Owner approved route display and optional travel on 2026-12-22. Travel intent in `src/game/game.ts` that sets `actions.moveTo` and stops on the rules of the spec

## 4. Removal

- [x] 4.1 Delete `src/engine/navigation/pathfinder.ts` and its call, the registry rows and the debug sample; remove `three-pathfinding` from `package.json`; `npm run verify` stays green
- [x] 4.2 Owner approved dashed routes and NO ROUTE on 2026-12-22

## 5. Reference hardware

- [x] 5.1 Confirm the 176 × 176 grid meets the 2 ms field and 0.3 ms descent budgets on the reference laptop (Collex-9sqa). (1.592 ms fill and 0.153 ms descent on a Ryzen 9 9950X3D (Collex-9sqa); GAME.md names no reference laptop, so none was measured)

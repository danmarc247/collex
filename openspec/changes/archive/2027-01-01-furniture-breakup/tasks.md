## 1. Pieces
- [x] 1.1 Cut every breakable model into parts of its own, with torn edges and a triangle limit
  - Evidence: `tests/unit/view/breakup/pieces.test.ts`, 13 kinds, 130 triangles a piece at most
- [x] 1.2 Fly, bounce, slide, roll and rest, with walls, limits and reduced motion (depends: 1.1)
  - Evidence: `flight.test.ts`: walls, corners, rest, both limits, reduced motion
- [x] 1.3 Take direction and force from the blow (depends: 1.2)
  - Evidence: `flight.test.ts` (five blows, eight sides), `breakup.test.ts` (blow read from events)

## 2. Impact
- [x] 2.1 Dust, floor marks, sparks, steam and the dying lamp in place of splinters and the rubble heap (depends: 1.2)
  - Evidence: `breakup.test.ts`, `tests/browser/propsSmashView.browser.test.ts`
- [x] 2.2 Landing sounds by material and weight, with a limit (depends: 1.2)
  - Evidence: `breakup.test.ts` (sound by material and weight, three in 0.1 s)

## 3. Close
- [x] 3.1 Add the REVIEW jump, pictures and a film from the play camera (depends: 1.3, 2.1)
  - Evidence: jump `furniture-breakup`; `review/2026-12-30/furniture-breakup/before-after.mp4`, `at-rest.jpg`
- [x] 3.2 Measure triangles, draw calls and frame time (depends: 2.1)
  - Measured on mid: draw calls 84-87 to 86-88, triangles at the end of the film 110,369 to 130,071, peak 159k unchanged
  - After the upload fix, mean frame time during the scripted run was 6.31 ms on mid and 6.68 ms on high. See verification.md for tails.

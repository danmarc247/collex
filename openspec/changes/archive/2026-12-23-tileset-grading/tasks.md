## 1. Data and maths (tests first)

- [x] 1.1 Failing unit tests `tests/unit/engine/grade.test.ts`: table complete for the 21 ids, limits, white versus dark rule, 8 bleach records, uniqueness, neutral grade identity, worked example for corroded_noir, black stays black
- [x] 1.2 `src/engine/grade.ts`: `GradeParams` type, `NEUTRAL_GRADE`, reference function `applyGradeCpu(rgb, grade)`, `lerpGrade(a, b, u)`, hex to linear
- [x] 1.3 `src/game/view/level/grades.ts`: the two tables of the spec as one `GRADES: Record<TilesetId, GradeParams>`, plus the exposure band per class

## 2. Post stack

- [x] 2.1 Failing browser tests in `tests/browser/renderer.browser.test.ts`: `grade` once in `steps` after `bloom` and before `vignette`; same draw calls as `{ grade: false }`; patch read-back equals the reference for 3 grades
- [x] 2.2 `src/engine/look.ts`: the `grade` step from uniforms (maths of the spec, no texture, no pass), `createPipeline` option `grade`, bloom tint on the glow term, vignette strength as a uniform replacing the `LOOK.vignette` constant
- [x] 2.3 TSL node count test: walk the grade step's graph, at most 40 arithmetic nodes, no texture node; import check on `src/engine/grade.ts`

## 3. Wiring and crossfade

- [x] 3.1 Failing unit tests for the crossfade: midpoint after 27 steps, end after 54, interrupted fade without a jump, test mode applies at once
- [x] 3.2 `PostControls` gets `gradeTarget` and `gradeBlend`; `src/game/game/levelGrade.ts` sets the target from `resolveTileset(level)`; title, world map and reference level use `NEUTRAL_GRADE`; the fade runs on simulation time. Test previews and the four REVIEW jumps show it; regular play waits for 4.2
- [x] 3.3 Debug view TILESETS tab shows each grade as a three-patch swatch next to the palette swatches

## 4. Review

- [x] 4.1 Fixed-camera before and after captures for all 21 tilesets (`?test=1&seed=7&scene=sector&tileset=<id>&forceWebGL=1`, hubs through `scene=hub`), with mean luminance, clipped and crushed numbers per image; bench of `__game.bench(120)` on the mid tier recorded in the bead
- [x] 4.2 Owner signs off the grades and decides the `GAME.md` exposure guard (approved by the owner on 23 Dec 2026 as built; grades stay off in regular play. The exposure guard covers only the reference shot (GAME.md))

## 1. Data and maths (tests first)

- [ ] 1.1 Failing unit tests `tests/unit/engine/grade.test.ts`: table complete for the 21 ids, limits, white versus dark rule, 8 bleach records, uniqueness, neutral grade identity, worked example for corroded_noir, black stays black
- [ ] 1.2 `src/engine/grade.ts`: `GradeParams` type, `NEUTRAL_GRADE`, reference function `applyGradeCpu(rgb, grade)`, `lerpGrade(a, b, u)`, hex to linear
- [ ] 1.3 `src/game/view/level/grades.ts`: the two tables of the spec as one `GRADES: Record<TilesetId, GradeParams>`, plus the exposure band per class

## 2. Post stack

- [ ] 2.1 Failing browser tests in `tests/browser/renderer.browser.test.ts`: `grade` once in `steps` after `bloom` and before `vignette`; same draw calls as `{ grade: false }`; patch read-back equals the reference for 3 grades
- [ ] 2.2 `src/engine/look.ts`: the `grade` step from uniforms (maths of the spec, no texture, no pass), `createPipeline` option `grade`, bloom tint on the glow term, vignette strength as a uniform replacing the `LOOK.vignette` constant
- [ ] 2.3 TSL node count test: walk the grade step's graph, at most 40 arithmetic nodes, no texture node; import check on `src/engine/grade.ts`

## 3. Wiring and crossfade

- [ ] 3.1 Failing unit tests for the crossfade: midpoint after 27 steps, end after 54, interrupted fade without a jump, test mode applies at once
- [ ] 3.2 `PostControls` gets `gradeTarget` and `gradeBlend`; `src/game/view/level/index.ts` sets the target from `resolveTileset(level)`; title, world map and reference level set `NEUTRAL_GRADE`; the fade runs on simulation time
- [ ] 3.3 Debug view TILESETS tab shows each grade as a three-patch swatch next to the palette swatches

## 4. Review

- [ ] 4.1 Fixed-camera before and after captures for all 21 tilesets (`?test=1&seed=7&scene=sector&tileset=<id>&forceWebGL=1`, hubs through `scene=hub`), with mean luminance, clipped and crushed numbers per image; bench of `__game.bench(120)` on the mid tier recorded in the bead
- [ ] 4.2 Owner signs off the grades and decides the `GAME.md` exposure guard

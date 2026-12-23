# Verification for tileset-grading

The game enables these previews in test mode with a tileset override or `grade=1`. Set `grade=0` for the comparison. Regular play retains its previous look until review. The presentation layer resolves grades from the same level data as the level view, outside the simulation.

The [capture measurements](../../../../engineering/evidence/tileset-grading.csv) cover 640 × 360, mid tier, seed 7, hero camera and hidden HUD. The gallery was captured during implementation before the neutral rounding correction. The ungraded comparison disables the grade graph. All 21 graded captures meet the mean and clipping bands. Full-frame pixels at or below 2 count as crushed, including the deliberate black exterior in the dark floors proposal. Fifteen dark tilesets exceed 4%. Corroded Noir has mean 21.06, 0.008% clipped and 48.37% crushed. The dark-sector check stays open for this conflict.

To reproduce the captures, serve a production build on port 4173 and run `node scripts/grade-gallery.mjs /tmp/grades`. Set `COLLEX_GRADE_GALLERY=/tmp/grades` when running the grade unit suite to remeasure the images. Set `VITE_GRADE_WEBGPU=1` for both the browser and Playwright grade suites to exercise the software WebGPU adapter as well as WebGL 2.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every tileset has a grade and no grade is orphaned | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The grade keys equal all 21 registered tilesets with no extra entries. |
| Numbers stay inside the limits | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — All channels and scalar limits hold, black shadow tints disable split and exactly the eight named records use bleach. |
| Tilesets differ from each other | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — All 21 records differ and the 16 sector zones exceed the minimum ten saturation values. |
| White tilesets are lifted, dark ones are not | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The four white-mode ids meet the lift floor and sub-unit gamma. All 17 others meet the inverse constraints. |
| Neutral grade changes nothing | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Neutral preserves all 125 combinations of five independent channel levels including HDR 4. |
| Worked example, corroded_noir | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Noir at 0.18 matches all nine component values after saturation, split and bleach within 0.004. |
| Black stays black | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — All 17 dark records meet the 0.015 ceiling and the three stricter records meet 0.004 after correcting Cyanotype lift. |
| Toning keeps brightness | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — At 0.05 the forge split warms the grey and changes luminance by less than three percent. |
| Shader matches reference | `tests/browser/grade.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Nine linear patches per backend match separate CPU-graded inputs through ungraded ACES within two output codes. |
| Step order | `tests/browser/grade.browser.test.ts`, `tests/browser/renderer.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Mid includes one grade between bloom and vignette. The full stack puts the grade after depth of field. |
| Same cost as no grade | `tests/browser/grade.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — With the same mid scene the draw count matches grade disabled and only the grade step differs. |
| Level change does not recompile | `tests/browser/grade.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Switching Noir to White Void changes the pixels with zero builder calls and unchanged renderer.info.memory.programs. |
| Both renderers | `tests/browser/grade.browser.test.ts`, `tests/e2e/grade.spec.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Production Corroded Noir boots confirm both WebGL 2 and WebGPU with the same grade. Both software backends also pass nine readbacks. |
| Midpoint | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The 54-step smooth transition reaches 0.80 saturation and halfway linear tint at step 27 and finishes at 0.90. |
| Interrupted fade | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — At step 20 every component of the interrupted transition equals the new starting value. |
| Test mode | `tests/e2e/grade.spec.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Two independent seed 7 Cyanotype loads on WebGL 2 report a complete blend and byte-identical hero-camera captures. |
| Only three effects | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Source checks exclude the listed extra effects, noise and sampling from the CPU and shader modules. |
| Bloom tint needs bloom | `tests/unit/engine/grade.test.ts`, `tests/browser/grade.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Minimal renders with grade and no bloom step and allocates no bloom tint node. |
| Cost count | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Traversing the actual grade and bloom tint graph counts at most 40 arithmetic nodes and zero texture nodes. |
| Vignette strength per tileset | `tests/browser/grade.browser.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — Linear framebuffer readback on mid grey confirms corner losses of 0.20 and 0.34 within 0.02. |
| Reference level | `tests/e2e/grade.spec.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The graded neutral reference and ungraded production reference produce byte-identical screenshots. |
| URL override | `tests/e2e/grade.spec.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The sector URL override selects Cyanotype saturation 0.95 and its corrected lift on the first presented frame. |
| Dark sector band | Planned check in `tests/browser/renderer.browser.test.ts` | Collex-4zd | Pending |
| White band | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The fixed hero-camera White Void capture has mean 214.26 of 255 and 0.023 percent clipped. |
| Gallery | `tests/unit/engine/grade.test.ts` | Collex-4zd | PASS 2026-12-22 at c8a4d824 — The gallery audit reads all 42 PNGs, verifies 21 matched before and after pairs and reproduces all three metrics for each frame. |

Owner review 22 on 23 December 2026 — Change approved once applied. Keep the dark image and adjust the reference exposure guard around mean 44.

Decision 22 applied. The reference guard now uses mean 35–55 and less than 18% crushed, retaining the 1% highlight limit.

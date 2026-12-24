# Verification for enemy-mesh-quality

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Registry check | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — all 32 registered files pass their class; kits, bosses and outpost files on disk equal the registry |
| Missing skeleton | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — a boss without joints is rejected with "joints 0 < 15"; a skeleton without a shin is named |
| Over budget | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — 6,400 triangles as a grunt are rejected with "tris 6400 > 6000" |
| Class mapping | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — the command accepts the shipped stand-in as a grunt |
| Boss budget is one number | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — the check at and above the limit reads the one table |
| All clips are there | `tests/unit/actors/meshBar.test.ts`, `tests/browser/actorReview.browser.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — no figure lacks a clip, in the files and in the figures the browser builds |
| Missing clip | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — a clip taken out of the set is named with its figure |
| Pace of every figure | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — every walking figure lies in its range; the stand-in runs on Running_A between 0.9 and 1.1 |
| Measured sliding | `tests/browser/actorReview.browser.test.ts`, `tests/unit/actors/footSlide.test.ts` | Collex-8an | Vitest Chromium passed 2026-12-24 (working tree on bd878a8f) — no planted foot of any walking figure slides further than its limit |
| Closed joints | `tests/browser/enemyChassis.browser.test.ts` | Collex-8an | Vitest Chromium passed 2026-12-24 (working tree on bd878a8f) — boots on the floor, body and limb parts overlap, forearms reach the hands, for each plain enemy |
| Sheet lists all | `tests/browser/actorReview.browser.test.ts` | Collex-8an | Vitest Chromium passed 2026-12-24 (working tree on bd878a8f) — 32 rows in the order of the registry, the closing line counts 32 models and none rejected, three panes, a clip can be held |
| Red row | `tests/unit/actors/meshBar.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — a model without a skeleton gets its reason in words; the browser test only saw rows that pass |
| Missing line | `tests/unit/content/assetSources.test.ts` | Collex-8an | Vitest passed 2026-12-24 (working tree on bd878a8f) — every file under public/assets has a line with source and licence |

Pictures of every figure before and after: `review/2026-12-24-models/` (not in git). WebGPU was not checked, only WebGL 2.

# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Corridor across the view | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "%s: the player and the floor within 1 m, beside them and towards the camera, are in view" (all places, 8 turns) | Collex-tq2e.1 | Passed 2026-12-30 |
| Clear view beside the gauge | `tests/unit/view/wallVisibility/lowWalls.test.ts` checks the Corroded Noir lamp at (66.5, 62.6), seed 7, and turns across a side wall in both motion settings. | Collex-hzfs | Passed 2026-12-31. WebGPU comparison in `review/2026-12-31/gauge/`. |
| Only close by | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "walls far away or behind the player keep their full height, at every turn and tilt" | Collex-tq2e.1 | Passed 2026-12-30 |
| Running along a wall and back | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "running along a wall and back shows the same heights, without a jump", "with reduced motion the change takes at most 0.3 m of walking" | Collex-tq2e.1 | Passed 2026-12-30 |
| Dark and pale Zones | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "every Zone has a line on low walls that differs from the colour beyond the floor" | Collex-tq2e.1 | Passed 2026-12-30 |
| Same game, same shadow | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "the level is unchanged, the shadow is that of the full wall, and there is no further draw call" | Collex-tq2e.1 | Passed 2026-12-30 |
| Lowered or covered | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "behind the lowered part nothing has an outline, behind the full part it still does"; `tests/browser/liveGameplay.browser.test.ts`: "a wall beside the player is low and shows the fight, a full wall farther away shows an outline" | Collex-tq2e.1 | Passed 2026-12-30, unit and browser test, and the six cases of `tests/browser/wallMarks.browser.test.ts` |


## 1 January 2027

The jumps `low-walls`, `low-walls-noir` and `low-walls-white` reproduce the three trouble spots. Matched captures are in `review/2026-12-30/low-walls/{before,after}/` with additional WebGL 2 captures in `after-webgl2/`. The later pressure gauge correction has its own pair in `review/2026-12-31/gauge/`.

With the wall shader enabled, Sub-Deck Media measured 11.6 ms per frame on mid and 12.1 ms on high in a 50-enemy fight (p95 18.4 and 23.5 ms). Forge measured 13.2 ms on both tiers (p95 29.9 and 30.7 ms). See the 1 January table in ../2027-01-01-monolith-scale/verification.md for GPU timing and test conditions. This measures a full frame and does not isolate wall cost.

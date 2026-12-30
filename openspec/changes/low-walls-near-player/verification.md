# Verification

| Scenario | Verification | Evidence |
|---|---|---|
| Corridor across the view | `tests/unit/view/wallVisibility/lowWalls.test.ts`: "%s: the player and the floor within 2 m, beside them and towards the camera, are in view" (all places, 8 turns) | Passed |
| Only close by | same file: "walls far away or behind the player keep their full height, at every turn and tilt" | Passed |
| Running along a wall and back | same file: "running along a wall and back shows the same heights, without a jump", "with reduced motion the change takes at most 0.3 m of walking" | Passed |
| Dark and pale Zones | same file: "every Zone has a line on low walls that differs from the colour beyond the floor" | Passed |
| Same game, same shadow | same file: "the level is unchanged, the shadow is that of the full wall, and there is no further draw call" | Passed |
| Lowered or covered | same file: "behind the lowered part nothing has an outline, behind the full part it still does"; `tests/browser/liveGameplay.browser.test.ts`: "a wall beside the player is low and shows the fight, a full wall farther away shows an outline" | Unit and browser test passed, as did the six cases of `wallMarks.browser.test.ts` |

Open: frame time on `mid` and `high` (task 1.3).

# Verification

First Zone: `corroded_noir`. The tests read every row of `towerTable.ts`, so a further Zone is tested as soon as it has a row.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A Zone has its towers | `tests/unit/view/towers/towers.test.ts`: all sixteen campaign rows, dimensions, placement and budgets | Collex-01uc.2 | Passed 2027-01-01 |
| The player is never covered by a tower | `tests/unit/view/towers/towers.test.ts`: "no tower crosses the line from the camera to the player, on any field, turn, tilt and zoom" (every fifth field, 8 turns, 3 tilts and zooms) | Collex-01uc.1 | Passed 2026-12-30 for `corroded_noir` |
| Bars keep to the palette | `tests/unit/view/towers/towers.test.ts`: "the bars have a hue of the Zone and stand in whole pairs at equal distances" | Collex-01uc.3 | Passed 2026-12-30 for `corroded_noir` |
| Wet ground repeats the bars | `tests/unit/view/towers/towers.test.ts`: "the ground repeats every bar with the glow and streaks it has, and no light is added" | Collex-01uc.3 | Passed 2026-12-30 for `corroded_noir` |

## 1 January 2027

All sixteen campaign tilesets have a row. The placement search narrows the footprint of the two halves in tight layouts while preserving the original height. `tests/unit/view/towers/towers.test.ts` checks the complete roster, ground exclusion, gate distance, draw and triangle limits, sightlines and paired lighting. The camera check samples every fifth floor tile, eight directions and three pitch/distance pairs. The five new review jumps are `forge-towers`, `glass-towers`, `white-towers`, `cortex-towers` and `finale-towers`.

Brave WebGPU, RTX 5090, 1920 × 1080, seed 7. Three alternated runs per build and tier in gpu/bench.sh, 120 quiet and 300 fight frames with 50 extra enemies. A is the preceding build (4484), B adds the remaining skyline placements and hub label fix. Medians of run statistics in ms. Both builds include wall cuts and grit.

[Skyline measurements](comparison.md)

The medians fit the 0.5/1 ms GPU limits for these two scenes. Concurrent verification affected CPU load and the repeated runs varied. The negative deltas cannot establish a speedup. Frame p95 exceeded 16.67 ms in all four cases.

Matched WebGPU pictures in review/2027-01-01/skyline/ use the six jump prefixes including noir. The baseline image disables towers. Depending on the direction, the closest roof can occupy only the very edge of the shot.

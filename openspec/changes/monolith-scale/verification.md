# Verification

First Zone: `corroded_noir`. The tests read every row of `towerTable.ts`, so a further Zone is tested as soon as it has a row.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| The player is never covered by a tower | `tests/unit/view/towers/towers.test.ts`: "no tower crosses the line from the camera to the player, on any field, turn, tilt and zoom" (every fifth field, 8 turns, 3 tilts and zooms) | Collex-01uc.1 | Passed 2026-12-30 for `corroded_noir` |
| Bars keep to the palette | `tests/unit/view/towers/towers.test.ts`: "the bars have a hue of the Zone and stand in whole pairs at equal distances" | Collex-01uc.3 | Passed 2026-12-30 for `corroded_noir` |
| Wet ground repeats the bars | `tests/unit/view/towers/towers.test.ts`: "the ground repeats every bar with the glow and streaks it has, and no light is added" | Collex-01uc.3 | Passed 2026-12-30 for `corroded_noir` |

Open, A Zone has its towers: only `corroded_noir` has a tower row (Collex-01uc.2).

Open: the cost on `mid` (limit 0.5 ms) and `high` (limit 1 ms) is not measured yet. The benchmark was stopped because the computer was too busy for a fair number. WebGL 2 was not looked at.

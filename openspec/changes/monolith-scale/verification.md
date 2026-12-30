# Verification

First Zone: `corroded_noir`. The tests read every row of `towerTable.ts`, so a further Zone is tested as soon as it has a row.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A Zone has its towers | `tests/unit/view/towers/towers.test.ts`: "stand outside the walkable ground, in one draw call and at most 25,000 triangles", "one mass, in two halves side by side, is far larger than the boss and stands near the gate" | task 1.1 | Passed for `corroded_noir`, the other Zones have no row yet |
| The player is never covered by a tower | same file: "no tower crosses the line from the camera to the player, on any field, turn, tilt and zoom" (every fifth field, 8 turns, 3 tilts and zooms) | task 1.1 | Passed for `corroded_noir` |
| Bars keep to the palette | same file: "the bars have a hue of the Zone and stand in whole pairs at equal distances" | task 2.1 | Passed for `corroded_noir` |
| Wet ground repeats the bars | same file: "the ground repeats every bar with the glow and streaks it has, and no light is added" | task 2.1 | Passed for `corroded_noir` |

Open: the cost on `mid` (limit 0.5 ms) and `high` (limit 1 ms) is not measured yet. The benchmark was stopped because the computer was too busy for a fair number. WebGL 2 was not looked at.

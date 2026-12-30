# Verification

Each scenario is proved by a gameplay test. All results are from 2026-12-30.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Returning after a long absence | `tests/unit/sim/outpostRepairs/earnAndRepair.test.ts`: returning after a long absence finds the same repair and the same repaired site, whatever the clock says (one minute, 15 years, backwards); `tests/unit/sim/outpostRepairs/earnAndRepair.test.ts`: never reads the system clock while a repair is used, saved and loaded; `tests/unit/sim/outpostRepairs/earnAndRepair.test.ts`: keeps a skipped repair through more replays and other outposts | Collex-37iz.3 | Passed 2026-12-30 |
| Choosing a repair | `tests/unit/sim/outpostRepairs/earnAndRepair.test.ts`: an ordinary finished replay earns one repair; a finished contract earns the same one repair; `tests/unit/sim/outpostRepairs/earnAndRepair.test.ts`: interact at the site restores it and a crew member speaks (5 outposts, nothing is paid); `tests/browser/outpostRepairs.browser.test.ts`: the interact key turns the broken detail into the repaired one (5 outposts, `low` tier) | Collex-37iz.3 | Passed 2026-12-30 |
| The outposts keep their floor | `tests/unit/sim/outpostRepairs/saveAndLayout.test.ts`: keep every walkable cell and their layout, broken or repaired (hashes measured before the change) | Collex-37iz.3 | Passed 2026-12-30 |
| Damaged repair record | `tests/unit/sim/outpostRepairs/saveAndLayout.test.ts`: an old save has nothing repaired; repairs damage (6 cases); keeps repairs through a round trip | Collex-37iz.3 | Passed 2026-12-30 |

The prompt, the save in the step of the repair and the five REVIEW jumps (`repair-outpost-04` to `repair-outpost-v`) are in `tests/unit/game/repairSites.test.ts`.

## Cost on the `low` tier

Same settled camera beside each site, without and with the site. The limits are 150 draw calls and 200,000 triangles.

- Outpost-04: Without 53 / 151,634; Broken 54 / 151,942; Repaired 54 / 151,814
- Outpost II: Without 47 / 84,000; Broken 48 / 84,830; Repaired 48 / 85,032
- Outpost III: Without 37 / 82,294; Broken 38 / 82,850; Repaired 38 / 82,722
- Outpost IV: Without 42 / 79,650; Broken 43 / 80,176; Repaired 43 / 80,144
- Outpost V: Without 56 / 83,792; Broken 57 / 84,704; Repaired 57 / 84,796

The highest value seen from the start and every station is 81 draw calls and 174,622 triangles, in Outpost-04 without the site.

## Still open

- `npm run verify` and the attached screenshot (task 3.1).
- Only the WebGL 2 path was looked at, not WebGPU.

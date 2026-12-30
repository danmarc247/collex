# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First sight | `course.test.ts`, `timeline.test.ts` (a second body of the same boss starts nothing) in `tests/unit/game/bossEntrance/`; films of six bosses | open | Passed; `review/2026-12-30/boss-entrance/` |
| All bosses | `entrances.test.ts`, `jumps.test.ts` in the same folder | open | Passed: names, lines, poses, jumps and a recorded sound for 17 of 17. The jump into the finale shows exactly one Sovereign |
| Attack in the air | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Same run | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Skip | `tests/unit/game/bossEntrance/course.test.ts`, `timeline.test.ts` | open | Passed for mouse, keyboard and gamepad |
| Reduced motion | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed; not yet looked at in a picture |
| Behind a wall | `tests/unit/game/bossEntrance/view.test.ts` | open | Passed |
| First boss of a session | Planned: frame times on tier mid | open | Open. While filming on ultra the longest frame during the name was 28.6 to 92.7 ms over all takes, on a machine shared with other jobs |

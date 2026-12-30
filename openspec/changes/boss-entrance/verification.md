# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First sight | `tests/unit/game/bossEntrance/course.test.ts`; film of the Rorschach Auditor | open | Passed; `review/2026-12-30/boss-entrance/first.mp4` |
| All bosses | `entrances.test.ts`, `jumps.test.ts` in the same folder | open | Names, lines, poses and jumps passed for 17; recorded sound for 1 of 17, so one test is red |
| Attack in the air | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Same run | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Skip | `tests/unit/game/bossEntrance/course.test.ts`, `timeline.test.ts` | open | Passed for mouse, keyboard and gamepad |
| Reduced motion | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed; not yet looked at in a picture |
| Behind a wall | `tests/unit/game/bossEntrance/view.test.ts` | open | Passed |
| First boss of a session | Planned: frame times on tier mid | open | Open. While filming on ultra the longest frame during the name was 28.6 to 35.0 ms in three takes |

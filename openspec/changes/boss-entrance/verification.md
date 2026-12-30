# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First sight | `course.test.ts`, `timeline.test.ts` (a second body of the same boss starts nothing) in `tests/unit/game/bossEntrance/`; films of all 17 bosses | open | Passed; `all.mp4` (six main bosses) and `eleven.mp4` in `review/2026-12-30/boss-entrance/` |
| All bosses | `entrances.test.ts`, `jumps.test.ts` in the same folder; `tests/browser/bossName.browser.test.ts` for size and contrast | open | Passed: names, lines, poses, jumps and a recorded sound for 17 of 17. The jump into the finale shows exactly one Sovereign. Every name whole at five window and interface sizes and readable on every Zone; largest size looked at: `name-largest.jpg`, `name-largest-white-zone.jpg` |
| Attack in the air | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Same run | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed |
| Skip | `tests/unit/game/bossEntrance/course.test.ts`, `timeline.test.ts` | open | Passed for mouse, keyboard and gamepad |
| Reduced motion | `tests/unit/game/bossEntrance/course.test.ts` | open | Passed; looked at: `name-reduced-motion.jpg` |
| Behind a wall | `tests/unit/game/bossEntrance/view.test.ts` | open | Passed |
| First boss of a session | Frame times on tier mid, new browser for every run, 0.7 s before the name until 0.5 s after it; `bossName.browser.test.ts` (rehearsal), `tests/unit/level/transmissions.test.ts` | open | Passed 2026-12-30: longest frame 16.8 ms in 7 of 7 runs (Auditor 2, Arbiter 2, Cortex, Deck, Coral). Before: Auditor up to 117 ms, Arbiter up to 100 ms. The other 12 bosses were measured once with an earlier build: at most 33.4 ms |

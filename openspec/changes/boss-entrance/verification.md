# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| First sight | `tests/unit/game/bossEntrance/course.test.ts`, `tests/unit/game/bossEntrance/timeline.test.ts` (a second body of the same boss starts nothing); films of all 17 bosses | Collex-g7gc.1 | Passed 2026-12-30; `all.mp4` (six main bosses) and `eleven.mp4` in `review/2026-12-30/boss-entrance/` |
| All bosses | `tests/unit/game/bossEntrance/entrances.test.ts`, `tests/unit/game/bossEntrance/jumps.test.ts`, `tests/browser/bossName.browser.test.ts` (size and contrast) | Collex-g7gc.6 | Passed 2026-12-30: names, lines, poses, jumps and a recorded sound for 17 of 17. The jump into the finale shows exactly one Sovereign. Every name whole at five window and interface sizes and readable on every Zone; largest size looked at: `name-largest.jpg`, `name-largest-white-zone.jpg` |
| Attack in the air | `tests/unit/game/bossEntrance/course.test.ts` | Collex-g7gc.2 | Passed 2026-12-30 |
| Same run | `tests/unit/game/bossEntrance/course.test.ts` | Collex-g7gc.2 | Passed 2026-12-30 |
| Skip | `tests/unit/game/bossEntrance/course.test.ts`, `tests/unit/game/bossEntrance/timeline.test.ts` | Collex-g7gc.2 | Passed 2026-12-30 for mouse, keyboard and gamepad |
| Reduced motion | `tests/unit/game/bossEntrance/course.test.ts` | Collex-g7gc.3 | Passed 2026-12-30; looked at: `name-reduced-motion.jpg` |
| Behind a wall | `tests/unit/game/bossEntrance/view.test.ts` | Collex-g7gc.3 | Passed 2026-12-30 |
| First boss of a session | Manual: frame times on tier mid, new browser for every run, 0.7 s before the name until 0.5 s after it; rehearsal in `tests/browser/bossName.browser.test.ts`, `tests/unit/level/transmissions.test.ts` | Collex-g7gc.6 | Passed 2026-12-30: longest frame 16.8 ms in 7 of 7 runs (Auditor 2, Arbiter 2, Cortex, Deck, Coral). Before: Auditor up to 117 ms, Arbiter up to 100 ms. The other 12 bosses were measured once with an earlier build: at most 33.4 ms |

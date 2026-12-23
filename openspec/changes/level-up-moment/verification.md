# Verification for level-up-moment

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One level | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — one grant from 2 to 3 announces the passive and rarity once |
| Two levels at once | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — a single grant from 4 to 6 announces both milestones together |
| At the cap | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — XP at level 30 emits nothing |
| In a fight | `tests/browser/levelUp.browser.test.ts` | Collex-pyxm.5 | Vitest passed 2026-12-23 — the line names the level, sits off the hero and takes no pointer input |
| Two in a row | `tests/unit/hud/levelUpFeed.test.ts` | Collex-pyxm.5 | Vitest passed 2026-12-23 — the second level replaces the line and restarts its time; the browser test shows one line |
| Read later | `tests/browser/levelUp.browser.test.ts` | Collex-pyxm.5 | Vitest passed 2026-12-23 — the mark stays until the sheet was opened and closed; marks last for the session |

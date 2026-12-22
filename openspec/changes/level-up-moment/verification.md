# Verification for level-up-moment

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One level | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — one grant from 2 to 3 announces the passive and rarity once |
| Two levels at once | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — a single grant from 4 to 6 announces both milestones together |
| At the cap | `tests/unit/sim/levelUpEvent.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at b21d3e5b — XP at level 30 emits nothing |
| In a fight | Planned check in `tests/unit/game/feedbackAndStats.test.ts` | Collex-lmux | Pending |
| Two in a row | Planned check in `tests/unit/game/feedbackAndStats.test.ts` | Collex-lmux | Pending |
| Read later | Planned check in `tests/unit/game/feedbackAndStats.test.ts` | Collex-lmux | Pending |

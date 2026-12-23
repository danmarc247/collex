# Verification for level-gap-difficulty

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Up to 2 levels above | `tests/unit/sim/levelGap.test.ts` | Collex-l1l1.2 | Vitest passed 2026-12-23 at Build 153 — gaps from -20 to 2 leave damage unchanged |
| Five levels above | `tests/unit/sim/levelGap.test.ts` | Collex-l1l1.2 | Vitest passed 2026-12-23 at Build 153 — hits on and by enemies 3 to 6 levels above |
| Elemental damage | `tests/unit/sim/levelGap.test.ts` | Collex-l1l1.2 | Vitest passed 2026-12-23 at Build 153 — elemental damage 5 levels above |
| Boss of an equal Zone | `tests/unit/sim/levelGap.test.ts` | Collex-l1l1.2 | Vitest passed 2026-12-23 at Build 153 — boss 3 levels above counts as equal |
| Light attack made heavy | `tests/unit/sim/levelGap.test.ts`, `tests/unit/sim/combatFairness.test.ts` | Collex-l1l1.5 | Vitest passed 2026-12-23 at Build 153 — 30 steps from 3 levels above, 18 when the hit stays light |
| Kill far above | `tests/unit/sim/levelGap.test.ts` | Collex-l1l1.6 | Vitest passed 2026-12-23 at Build 153 — 10 % of the XP 5 levels above |
| Too early | `tests/unit/playthrough/templates/playTemplate.ts` | Collex-l1l1.3 | Vitest passed 2026-12-23 at Build 153 — 15 of 15 templates do not finish, 21 of 21 finish the Zone of their level |

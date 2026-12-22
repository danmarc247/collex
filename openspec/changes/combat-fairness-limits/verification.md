# Verification for combat-fairness-limits

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Time to leave | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Standing still | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Roster check | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Aura visible | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Boss phase 3 | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Under-levelled | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Two slams together | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Small hits | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Elite first | Planned check in `tests/unit/sim/combat.test.ts` | Collex-lmux | Pending |
| Shocked | `tests/unit/sim/combatFairness.test.ts` | Collex-lmux | Vitest passed 2026-12-23 — a hit that shock lifts over the limit is survived at full health |
| Crowd | `tests/unit/sim/combatFairness.test.ts`, `tests/unit/sim/lateSectorFairness.test.ts` | Collex-ljlz | Vitest passed 2026-12-23 — 12 enemies around a standing player keep to three marked attacks and all get a turn |
| Boss in a crowd | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — a late boss starts its sweep on time, and the next normal enemy waits |
| Waiting hounds | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — 12 hounds keep their distance and pounce at least 25 times in 1,200 steps |
| Abilities of the late sectors | `tests/unit/sim/lateSectorFairness.test.ts` | Collex-h3gn | Vitest passed 2026-12-23 — five crowds of Sector IV and V keep to three marked attacks and the gap between them |
| Sector III | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — a volatile enemy leaves a marked explosion |
| Sector I | `tests/unit/sim/volatileBySector.test.ts` | Collex-d416 | Vitest passed 2026-12-23 — no enemy of a floor has the trait |

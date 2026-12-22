# Verification for death-recap

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mixed damage | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Mixed damage: a melee hit, a hazard and burn give one entry of each kind |
| Old damage drops out | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Old damage drops out after 601 steps |
| Same result | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Same result: reading the history in every step changes nothing |
| Killed by an elite | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Killed by an ailment | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Cleared on respawn | `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Recap visible | Planned check in `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Pending |
| Single source | Planned check in `tests/unit/sim/damageHistory.test.ts` | Collex-lmux | Pending |

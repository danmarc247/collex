# Verification Traceability: ailment-combos-and-enemy-statuses

Planned test targets:
- Unit suite: `enemyAilments.test.ts` (buildup, decay, thresholds, debuffs, combos)
- Browser suite: `enemyCombos.browser.test.ts` (TSL combo VFX, WebGL fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hitting an enemy with an electric attack increases its shock buildup gauge by the weapon's elemental power value | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — increases shock buildup gauge by weapon elemental power and scales by enemy resistance |
| When no elemental damage is received for a specified delay, the buildup gauge decays at a fixed rate per simulation step | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — decays partial buildup after decayDelaySteps without re-application |
| Reaching 100% burn buildup triggers the burn status, dealing periodic damage over time on fixed tick cadences | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — activates burn DoT at 100% threshold and deals deterministic periodic damage |
| Reaching 100% cryo buildup applies movement and attack speed reduction | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — reduces movement and action speed by 50% when cryo buildup reaches threshold |
| Applying shock to a burning enemy triggers an Overload blast that deals AoE damage to nearby entities | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — detonates Burn + Shock into Overload AoE blast affecting nearby enemies within radius |
| Applying burn to a poisoned enemy spawns a Volatile Slag cloud dealing persistent area damage | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — detonates Poison + Burn into a persistent Volatile Slag cloud entity |
| Applying a heavy impact or physical hit to a frozen (cryo) enemy triggers a Shatter burst | `tests/unit/sim/ailmentCombos.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — detonates Cryo + heavy impact into Shatter scaled to enemy health |
| A baton hit builds up shock | `tests/unit/sim/enemyAilmentsInPlay.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/enemyAilmentsInPlay.test.ts` |
| Shock on a boss | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| Cold on a boss | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| A boss can not be held in place | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| Skill text names the boss limit | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| Weak hits on a cold boss | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| A boss next to a shattered enemy | `tests/unit/sim/bossAilmentLimits.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/bossAilmentLimits.test.ts` |
| A cold build against a zone boss | `tests/unit/sim/coldBossFight.test.ts` | Collex-3ntw | Passed 2026-12-22: `npx vitest run tests/unit/sim/coldBossFight.test.ts` |

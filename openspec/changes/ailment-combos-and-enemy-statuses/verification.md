# Verification Traceability: ailment-combos-and-enemy-statuses

Planned test targets:
- Unit suite: `enemyAilments.test.ts` (buildup, decay, thresholds, debuffs, combos)
- Browser suite: `enemyCombos.browser.test.ts` (TSL combo VFX, WebGL fallback)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hitting an enemy with an electric attack increases its shock buildup gauge by the weapon's elemental power value | Planned unit test (enemyAilments) | TBD | Pending implementation |
| When no elemental damage is received for a specified delay, the buildup gauge decays at a fixed rate per simulation step | Planned unit test (enemyAilments) | TBD | Pending implementation |
| Reaching 100% burn buildup triggers the burn status, dealing periodic damage over time on fixed tick cadences | Planned unit test (enemyAilments) | TBD | Pending implementation |
| Reaching 100% cryo buildup applies movement and attack speed reduction | Planned unit test (enemyAilments) | TBD | Pending implementation |
| Applying shock to a burning enemy triggers an Overload blast that deals AoE damage to nearby entities | Planned unit test (enemyAilments) | TBD | Pending implementation |
| Applying burn to a poisoned enemy spawns a Volatile Slag cloud dealing persistent area damage | Planned unit test (enemyAilments) | TBD | Pending implementation |
| Applying a heavy impact or physical hit to a frozen (cryo) enemy triggers a Shatter burst | Planned unit test (enemyAilments) | TBD | Pending implementation |

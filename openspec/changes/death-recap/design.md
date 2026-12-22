# Design: Death recap

Skills: `game-systems`, `ui-input-accessibility`, `test-strategy`.

## Decision: record in the simulation

The HUD could collect `hit` events, but ailment ticks do not emit them today and events carry no source name. The simulation knows both. A ring buffer of 32 entries costs nothing per step.

## Decision: a hint per kind, not per enemy

Four strings are easy to keep true. Hints per enemy would need upkeep with every roster change.

## Decision: merge on read

Options: (a) merge losses while writing, which keeps 32 entries in memory; (b) keep the single losses of the last 600 steps and merge them when somebody reads. With (a) a fire of 30 s stays one entry that also counts what happened long ago. Chosen: (b). The list drops old losses with every new one, so it stays short.

## Where it lives

| Module in `src/sim/systems/` | Content |
|---|---|
| `damageCause.ts` | Types: kind, source, cause |
| `damageHistory.ts` | Record, `readDamageHistory(sim)`, `readKillingBlow(sim)`, reset |
| `playerDeath.ts` | The death of the player, one function for hits and ailments |
| `hazardTicks.ts` | `hazardHit` for every ground hazard and trap |

`hurtPlayer` records a melee hit of its source unless the caller passes a `cause`. A source is an id: the archetype or body kind of an enemy, the model or sound id of a boss, or `burn`, `slag`, `vent`, `arc`, `barrel`, `laser_prism` and the like. The interface owns the names. Burn from the ground of Sector II names `act2_hazard:<zone>` as its cause. A bolt describes its shooter in its first step, because the shooter may be dead when it hits.

The amount is the damage after armour and shields, not cut off at the health that was left.

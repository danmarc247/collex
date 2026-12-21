# Design: Replay goals after the finale

Skills: `game-systems`, `test-strategy`, `performance-budgets`.

## Proposed conditions (owner chooses)

| Condition | Drawback | Reward |
|---|---|---|
| Blackout | light only around the player and enemies | +20 % item chance |
| Wet floor | dodge distance +40 %, no quick stop | +15 % Scrip |
| Dry supply | no stims drop | +25 % chance for tier 5 and up |
| Double cast | every elite pack has two elites | twice the elite drops |
| Live audience | Friction rises steadily | +30 % signature relic chance |
| Short takes | leaving a room without a kill for 20 s wakes the next pack | +20 % item chance |
| Overtime | bosses start in phase 2 | one more boss drop |
| Faulty props | breakable props explode after a marker | +25 % Alloy |

## Decision: three fixed levels, not a ladder

A ladder without end is the endless mode the owner ruled out. Three levels give a goal that can be finished.

## Order

Depends on the free roam flag of `act4-finale` (set by every ending, not by the boss kill), the Sector IV and V Zones and the finale. Threat uses the per-floor multipliers for damage, which nothing reads today (separate bug bead).

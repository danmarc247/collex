# Design: Combat fairness limits

Skills: `game-systems`, `game-feel`, `performance-budgets`.

## Decision: grace only after heavy hits

Full protection after any hit lets a weak hit shield the player from a boss slam. Protection only after a hit of 15 % or more removes stacked deaths and keeps swarms dangerous.

## Decision: 6 attackers

The rule must not make a pack look passive. Six fit around the player at melee reach. The number sits in `tuning.ts` for the owner's play session.

## Cost

The attacker count runs inside the staggered tactics pass and has to stay inside the 4 ms step budget with 50 enemies awake (see `Collex-gbjj`).

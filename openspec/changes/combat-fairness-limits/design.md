# Design: Combat fairness limits

Skills: `game-systems`, `game-feel`, `performance-budgets`.

## Decision: grace only after heavy hits

Full protection after any hit lets a weak hit shield the player from a boss slam. Protection only after a hit of 15 % or more removes stacked deaths and keeps swarms dangerous.

## Decision: 3 marked attacks, one after the other

The first version let 6 melee enemies attack at once and did not count ranged ones. In a crowded foundry room nine smelters aimed at the same moment and their lanes covered the floor: a warning that covers everything warns of nothing. Options: (a) draw lanes as outlines, which is easier on the eyes but leaves no way out; (b) shorten the lanes, which changes every enemy; (c) limit how many marked attacks run near the player. Chosen: (c), for melee and ranged attacks alike. The gap of 15 steps lets the player read them one by one. The numbers sit in `markedAttacks.ts`.

A waiting enemy circles its target at half speed. All enemies of a pack circle in the same direction, so that they do not block each other.

## Cost

The attacker count runs inside the staggered tactics pass and has to stay inside the 4 ms step budget with 50 enemies awake (see `Collex-gbjj`).

## Where the rules live

Options: (a) write them into `combat.ts` and `enemies.ts`; (b) one module per rule, with one wiring line at each place of use. Chosen: (b), because both files are to be split and several sessions work in them.

| Module in `src/sim/systems/` | Rule |
|---|---|
| `hitLimits.ts` | Limit for one hit, grace period, minimum warning |
| `deathBlasts.ts` | Marked, delayed death explosions |
| `markedAttacks.ts` | At most 3 marked attacks, a gap between starts, elites first |
| `attackTurns.ts` | The pass that picks who may attack next, and how a waiting enemy circles |
| `deathBlastHits.ts` | The hit of a death explosion |
| `enemyStats.ts` | Numbers and raw attack damage of an enemy |
| `enemyAuras.ts` | Radius of every burn aura, read by the rules and by the view |

## Decision: when the limit for one hit applies

The attacker's level travels with the hit, also for bolts and canisters whose shooter has died. Damage without an attacker (barrels, traps) has no level and is not limited. The limit comes after every multiplier on the raw damage and before armour. Damage that ticks (burning floor, vents, laser prism) neither starts nor respects the grace period.

## Decision: warnings follow the real damage

Options: (a) raise the warning in the enemy tables; (b) compute it when the attack starts. A table cannot know that elites, affixes and deeper floors hit harder, so (b): the marker and the wind-up both use the longer of the table value and the minimum for the damage of this attack. Zone boss attacks all take more than 8 %, so their shortest wind-up is 30 steps.

## Decision: a lunge hits only inside its marker

The body of a lunging enemy touches players beside and behind its marker. Options: (a) a wider marker, which no existing shape matches; (b) the lunge hits only players inside the marked sector. Chosen: (b). It makes a side step a reliable answer.

## Decision: who attacks next

A pass before the enemy loop counts the running attacks and picks one enemy: elites first, then the longest wait, then entity order. Only this enemy may start in this step. Bosses and the enemies they call in start without asking, and their start opens the gap for the others.

## Decision: the volatile trait

Outside Sector II the trait only played its sound. Now every volatile enemy explodes, with the marker of `deathBlasts.ts`. The burn aura stays a feature of Sector II. Sector I bars the trait; the next trait of the same draw takes its place, so all other enemies keep theirs.

## Decision: aura rings only near the player

A foundry floor has 74 to 77 smelters on average, and nine awake ones covered the floor of one room with stripes. Rings of all awake enemies: true, but the crowd reads as one mass. Only the nearest three: calm, but it hides an area that burns. Chosen: every ring whose rim is at most 2 m away or that the player stands in, fading out over one more metre. Nothing that can burn the player in the next moment is hidden.

## Not covered here

The abilities of Sectors III to V on `impl/sector45-behaviours` follow these limits after both branches are merged: death blasts there warn for 45 steps (48 needed) and the hound pounce for 26 (30 needed).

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
| `abilityTurns.ts` | How the abilities of Sectors III to V ask for a place |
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

## Decision: abilities of Sectors III to V

They run next to the normal attacks and drew their own markers, so up to 7 ran at once. Options: (a) the pass before the enemy loop predicts which ability is ready, which repeats every range and cooldown rule; (b) an ability asks when it is ready and starts once the pass has picked it, one step later at the earliest; (c) a second limit for abilities, which allows 3 and 3 at once. Chosen: (b).

- Pounce, tether, freezing pulse, volley and barrage take a place. An enemy runs one marked attack at a time. A barrage waits for its turn after the shield breaks.
- Beam, sweep and floor circles of a boss count, but never wait. The enemies that a late boss calls in are its adds.
- The volley of a drafting drone had no warning. It now marks its cone and flies where it was aimed.
- Bolts, circles and blasts carry the level of their enemy and the length of their warning, so the limit for one hit applies.
- The canister of a ranged enemy counts until it lands, and a ranged enemy counts from its full attack range, because its marker lies at the player.

## Decision: a waiting enemy keeps the distance its ability needs

Hounds that waited walked up to the player, too near for a pounce: twelve around a player who stood still pounced 58 times in 20 s before the limit and never after it. Options: (a) leave it; (b) let abilities go first, which starves the bites; (c) a waiting enemy circles at the distance its ability needs, 4.6 m for the pounce and 8 m for the tether. Chosen: (c), by the coordinator. A hound that is already next to the player bites as usual. The owner judges the feel in the trial version.

Hounds of level 30 in 20 s. Standing still: mean of 4 seeds. Moving: mean of 6 movement patterns with 6 seeds each. Damage is before the player's gear.

| Case | Pounces before the limit | Pounces now | Damage before the limit | Damage now |
|---|---|---|---|---|
| 1, player stands still | 10 | 9 | 987 | 893 |
| 4, player stands still | 40 | 36 | 3868 | 3489 |
| 12, player stands still | 58 | 29 | 6248 | 3260 |
| 4, moving player | 33 | 30 | 906 | 844 |
| 12, moving player | 54 | 30 | 1385 | 765 |

The damage around a moving player depends strongly on the pattern: with 4 hounds one circle gave 52 before and 667 now, a tighter one 473 and 7. Twelve weavers tether 12 to 15 times instead of 38, with or without this rule: they already stood at the right distance and wait for their turn.

Boss fights in Sectors IV and V, scripted player, 6 seeds, 2 weapon classes: medians 87 to 155 s, all runs 76 to 176 s.

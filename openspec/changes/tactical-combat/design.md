
## Teach combinations and reward precise defence

Teach one interaction through combat with a single dismissible hint. Use a guaranteed skill grant independent of loot and chassis. Keep existing Overload, Slag and Shatter. Treat Relay as a separate shock finisher with no recursive procs. Use one fixed-step attack identifier per threat for refunds. Preserve buffered input, recovery cancellation, attack cadence and dodge cost. Compare matched level, gear, seed and pack across weapon families. Target 25–35% less median pack time than basic attacks alone. Check boss time and incoming damage separately before tuning.

## Starter feasibility

Test Slurry Trench with Blood Orbit first. Slurry currently needs eight pulses at 14 poison per pulse to reach 100. That takes almost the entire field duration. Blood Orbit applies 100 burn on contact. The two casts cost 56 energy. Test actual casts against moving, level-matched enemies before choosing the grant. Reject a pair that only works on stationary training targets or requires a rare drop. If necessary, concentrate the same total poison into earlier pulses and recheck late-game interactions. Keep the four bindings under player control.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- Every chassis can use Slurry Trench and Blood Orbit from level 3. The grant fills empty slots only. With no empty slot, the prompt names the skill panel and changes nothing.
- Eligibility comes from the level, so an old save at level 3 or above gets the grant without a migration. Only "prompt seen" is stored.
- The finisher is the last strike of the melee chain, or a melee skill with at least 45 stagger. The arc deals 50 % of the finisher's damage to the nearest living enemy within 5 m. Ties go to the lower entity id. The hit is secondary and starts no ailment combo, arc or relic.
- Stagger immunity applies to lesser enemies. Elites and bosses keep their present rules.
- Crimson stripes belong to enemy danger zones. Player effects that use the same colour on the ground change, not the enemy ones.
- The precision window is the first six steps of a dodge. Credit needs an attack that would have hit. The threat id makes it pay once per dodge.

## Elite strikes and their warnings

Steps from the first marker to the damage, before the change. An attack that takes more than 8 % of the health of a character at the enemy's level already warns for at least 30. That covers every elite strike in the table except the volley, whose three bolts count one by one.

| Elite strike | Before | After | Reason |
|---|---|---|---|
| Proxy Frame arc | 30 (own 20) | 39 | raised |
| Runner lunge | 30 | 39 | raised |
| Enforcer slam | 36 | 39 | raised |
| Heretic canister | 64 (24 throw, 40 flight) | 64 | Longer than 54 and kept. The marker lies under the player, who has to walk out of it. |
| Drone shot | 30 (own 18) | 39 | raised |
| Foundry Smelter bolts | 36 | 39 | raised |
| Ferrofluid Hound lunge | 30 (own 18) | 39 | raised |
| Sodium Arc Drone shot | 30 | 39 | raised |
| Slag Brute slam | 38 | 39 | raised |
| Sector III to V bodies, normal attack | as their base kind | 39, canister 64 | They use the base kind's timing. The `telegraphSteps` of those rosters serve only their special abilities. |
| Drafting Drone volley | 18 | 39 | raised. Three light bolts from an elite are still an elite's strike. |
| Void Fracture Hound pounce | 30 (own 18 and 8 leap) | 39 | raised |
| Astrolabe Arbiter barrage | 30 (own 24) | 39 | raised. The bolts fly after that. |
| Cryo-Lock Warden pulse | 45 | 45 | In range. It chills and deals no damage. |
| Synaptic Weaver tether | 32 | 32 | It deals no damage, so it is not a dangerous strike. |
| Volatile death blast | 48 | 48 | In range, and unchanged for all enemies. |

- One rule covers every row: `warnStepsAgainst` never returns less than 39 for an elite. No table of single attacks has to be kept.
- Cold stretches an elite's wind-up beyond 54 steps. The player causes that, and it helps the player, so it stays.
- Support enemies (turret 45, caller 90) are never elite.
- Bosses are not elites here. Their patterns keep their own warnings of at least 30 steps, because boss length and phase cadence are tuned against them.

## Crimson on the ground

The marker of an enemy attack is hazard red `#FF2A1A` with amber stripes and a dark double outline. Stripes come only from `telegraphs`, `auraMarks` and the sector marks, all of them enemy danger.

| Player effect | Colour before | Decision |
|---|---|---|
| Ring where an elite dies | crimson `#D1123F` | white. It spreads over the floor while other elites wind up. |
| Ring where a boss dies | crimson | white, same ring |
| Lock-on ring under the enemy at the pointer | `#FF2E55`, the nearest of all to hazard red | pale `#F2EEE6` |
| Paint of the second pole-cannon stroke, of two skills, of Second Take and of kills | crimson paint | Kept. Paint is a floor surface with rules of its own (`paint-grid`, `weapons`), carries no stripes or outline, and the marker is tested on every paint colour. |
| Droplets of a hit or kill | crimson | Kept. Particles in the air, not a zone on the ground. |
| Ring and beam of a tier 5 drop | crimson | Kept. It is the rarity colour and marks loot, not an effect of the player. |

The rings of the player's own death and of a boss's phase change stay crimson: both are caused by enemies.

## Hit reaction and damage sounds

- A lesser enemy flinches for 12 steps, also when cold slows its other timers. For the next 60 steps nothing staggers it, and hits build no stagger. Relics and the light cone obey the same rule, otherwise they could still lock a pack.
- A hit carries the element it was dealt with. Physical, burn, poison, shock and cold each have one sound. A critical elemental hit uses the element's sound, pitched up. Every elemental sound plays at most twice per frame, under the existing limit per frame for all sounds.
- The ring of a fallen elite has a third of its former gain, because white is much brighter than crimson. At gain 3 a burst of effects hid half of a marker's outline for 0.3 s with reduced motion. Now at least half shows at once and 95 % after 0.3 s.

### Cost for the player

96 fights per cell (levels 5, 12, 20 and 27, 24 seeds), against a pack of 12 or four elites, with the same equipment. Before / after: seconds to clear, and damage taken as a share of maximum health.

| Fight | Hammer | Baton | Shotgun | Rifle |
|---|---|---|---|---|
| Pack, never dodging | 5.67 / 5.67, 0.149 / 0.149 | 5.73 / 5.86, 0.085 / 0.089 | 6.40 / 6.35, 0.009 / 0.011 | 3.29 / 3.29, 0.002 / 0.002 |
| Pack, dodging | 7.75 / 7.75, 0.016 / 0.016 | 5.26 / 5.43, 0.011 / 0.007 | 6.66 / 6.40, 0.011 / 0.004 | 2.73 / 2.73, 0 / 0 |
| Elites, never dodging | 7.13 / 6.87, 0.241 / 0.064 | 4.74 / 4.79, 0.033 / 0.036 | 6.43 / 6.43, 0 / 0 | 2.48 / 2.48, 0 / 0 |
| Elites, dodging | 6.53 / 5.75, 0.016 / 0.008 | 4.41 / 3.93, 0.026 / 0.003 | 6.33 / 6.32, 0.002 / 0.002 | 2.34 / 2.34, 0 / 0 |
| Pack with 5 times the health, never dodging (48 fights) | 21.6 / 22.2, 0.74 / 0.81 | 16.7 / 17.3, 0.38 / 0.50 | 28.8 / 27.8, 0.35 / 0.31 | 10.8 / 10.7, 0.09 / 0.11 |
| Pack with 5 times the health, dodging (48 fights) | 23.4 / 24.0, 0.20 / 0.16 | 16.4 / 18.1, 0.12 / 0.21 | 33.0 / 32.9, 0.15 / 0.16 | 10.8 / 10.8, 0.05 / 0.04 |

Normal packs cost the same within the spread. Packs that last long enough to be staggered often cost the baton most, which lived on stun-locks: up to 10 % more time and about 0.1 more of a health bar. The standard error of these cells is 0.03 to 0.13, so only the direction is certain. Every fight with the new rules was won. Elites hurt a halberd less, thanks to the longer warning.

The twelve operatives of the finale live longer, so there it matters: the shotgun needed 61.6 s instead of 54.5 s (goal 30 to 60). Their health factor went from 126 to 120. Median seconds of 15 fights after that: halberd 38, baton 39, shotgun 60, rifle 31. Shotgun and rifle sit at the two ends of the goal, as they did before.

## Which attacks refund energy

An attack names itself with a threat id: the attacker and the step its strike began, or the shot. Only calls that pass an id can refund, so a new source of damage pays nothing until somebody decides that it should.

- Pays: melee strikes, bolts, canisters, pounces, boss patterns, sweeps and beams.
- Pays nothing: floor hazards, lasting ticks, barrels, and death blasts. A death blast has no attacker left, and the player chooses when it starts.
- Pays nothing: tether and cold pulse, which deal no damage, and any hit the grace period would have stopped.
- One dodge pays once, and one threat pays once, also across two dodges.
- The refund is 15 % of maximum energy, up to the maximum. A dodge costs 20, so at 100 energy a perfect dodge still costs 5. From 134 maximum energy on a perfect dodge gains a little. It needs a new enemy attack each time, so it cannot be repeated at will.

## Poison schedule and the first zone boss

Feasibility failed with eight pulses of 14 poison: poison became active 240 steps after the cast, and on normal level 3 enemies no combo went off. The same 112 poison now lies in the first two pulses that hit a target, 56 each. At level 28 with rarity 4 gear, packs take the same time as before. A boss sees Volatile Slag 4 times instead of 2 with halberd and rifle, and the median fight changes by 1 s at most.

Blood Orbit kills the weakest normal enemies (stand-in, runner, heretic) of level 3 before its burn applies. The combination shows on enforcers, elites and bosses. That is a limit of this pair and was not changed.

The pair adds two damage skills to a character that had one, and the boss of `corroded_noir` fell in under 60 s. Same fixture, boss health 2.5, seconds for seeds 1, 2, 3 and 7 with skills:

| Tree | Hammer | Rifle |
|---|---|---|
| before the change (0b8b7eb2) | 89, 81, 87, 79 | 87, 71, 75, 72 |
| now | 61, 56, 60, 56 | 54, 47, 53, 54 |
| now, pair not castable | 89, 81, 87, 79 | 87, 71, 75, 72 |
| now, old poison schedule | 62, 56, 61, 56 | 54, 46, 54, 55 |

So the pair itself shortened the fight, not the poison schedule. The lead chose boss health 3.0 for this zone, the smallest value tried that passes both boss tests.

Sixteen scripted characters (four weapons, seeds 1, 2, 3 and 7) played the prologue and the zone. All met the boss at level 3 with the pair on their keys. The table repeats that boss in an arena with the gear they wore, mortal, with five stims and 12 fights per cell: median seconds of won fights / deaths / median health bars lost.

| Level 3 | 2.5 | 3.0 | 3.1 |
|---|---|---|---|
| Hammer, skills | 79 / 0 / 1.6 | 91 / 1 / 2.2 | 82 / 3 / 2.0 |
| Baton, skills | 73 / 0 / 1.0 | 88 / 1 / 1.7 | 92 / 0 / 1.4 |
| Shotgun, skills | 87 / 0 / 0.7 | 107 / 0 / 1.0 | 113 / 0 / 0.8 |
| Rifle, skills | 44 / 0 / 0.1 | 55 / 0 / 0.2 | 54 / 0 / 0.2 |
| Hammer, no skills | 181 / 1 / 1.9 | 213 / 2 / 1.6 | 240 / 1 / 2.0 |
| Baton, no skills | 118 / 1 / 1.5 | 149 / 1 / 1.6 | 157 / 0 / 1.8 |
| Shotgun, no skills | 123 / 0 / 0.7 | 151 / 0 / 0.9 | 154 / 0 / 0.9 |
| Rifle, no skills | 101 / 0 / 0.1 | 121 / 0 / 0.2 | 125 / 0 / 0.2 |

Known cost: with campaign gear a halberd without any skill needs about 213 s, above the 180 s goal, which it already missed at 2.5. A rifle with skills stays at 55 s, below 60 s. The fixture passes in both cases. The fixture gives the same seconds with stagger recovery and the dodge refund in the tree (2026-12-30, 09:40). The table above was measured before both, so task 1.5 measured the campaign gear again.

Measured again on build 131, 30 December 2026: nine characters per weapon played prologue and zone, then three arena fights each with their own gear and five stims. Median seconds / deaths / median health bars lost: hammer 82 / 1 / 1.8, shotgun 94 / 0 / 0.7, rifle 61 / 0 / 0.2 with skills; hammer 211 / 2 / 2.0, shotgun 134 / 0 / 0.7, rifle 141 / 0 / 0.2 without. In the zone itself the fights took 100, 117 and 71 seconds. Boss health 3.0 stays. The hammer without any skill stays above 180 s.

## Who sees the prompt

The prompt teaches a beginner, so it has two limits. It shows from level 3 to 5 only, the first two zones. A character above that gets the pair on free keys once and no prompt. It also stays away when the player decided against the pair, which means a skill of the pair is on no key after the player put another skill on a key or took one of the pair off. Keys filled by gear or by an old save are not a decision. Putting a skill of the pair on a key takes the decision back, so following the prompt does not end it. In each case the same saved mark is set, and nothing new is stored.

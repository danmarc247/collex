# Design: Boss signature relics

Skills: `game-systems`, `test-strategy`, `content-standards`.

## Decision: tier 4, from character level 12

An effect that rewrites a rule belongs to tier 4 in this game, and tier 4 unlocks at character level 12. Sector I is played at levels 1 to 7, so its relics are a reason to come back, not a first reward. They keep the boss's level like any boss drop: the effect works at any level, and farming a weak boss gives no strong base values. Once all 15 Zones follow the player's level, the relics do too.

Rejected: letting the effect appear on lower tiers. It would break the rule that rarity follows the character level.

## Decision: six effects that reuse existing parts

Each effect uses stagger, paint, cooldown, pull or projectile blocking, which the simulation has or needs elsewhere. A decoy after a dodge was dropped because the relic effect `cardboard_decoy` already does that, a raised wall because it would change navigation.

## Note on `static_debt`

`gameplay-rulebook` (*Relic effects*) describes Static Debt on relics as a label only. That is the state of the code. Task 2.3 changes it, so correct that sentence in the same commit.

## Decision: rising chance instead of a fixed one

A fixed 20 % leaves about 1 player in 9 without a relic after 10 kills. The rising chance reaches 100 % on the ninth kill.

# Design: Boss signature relics

Skills: `game-systems`, `test-strategy`, `content-standards`.

## Decision: tier 4, from character level 12

An effect that rewrites a rule belongs to tier 4 in this game, and tier 4 unlocks at character level 12. Sector I is played at levels 1 to 7, so its relics are a reason to come back, not a first reward. They keep the boss's level like any boss drop: the effect works at any level, and farming a weak boss gives no strong base values. Once all 15 Zones follow the player's level, the relics do too.

Rejected: letting the effect appear on lower tiers. It would break the rule that rarity follows the character level.

## Decision: six effects that reuse existing parts

Each effect uses stagger, paint, cooldown, pull or projectile blocking, which the simulation has or needs elsewhere. A decoy after a dodge was dropped because the relic effect `cardboard_decoy` already does that, a raised wall because it would change navigation.

## Note on `static_debt`

`gameplay-rulebook` (*Relic effects*) described Static Debt on relics as a label only. Task 2.3 changed the code and that sentence together.

## Decision: rising chance instead of a fixed one

A fixed 20 % leaves about 1 player in 9 without a relic after 10 kills. The rising chance reaches 100 % on the ninth kill.

## Decision: the three effects that were only promised get their effect

Options: remove them from items, or build what their text says. Removing them would take away the only effect of four relics and two gems the players already own, so they are built, small:

- **Static Debt**: 8 debt per enemy hit with any weapon. Pellets of one shot count once per enemy.
- **Second Take**: a slain normal enemy becomes a decoy for 60 steps that ends in a splash of paint, at most every 240 steps. Without the pause every pack would chase its own dead.
- **Sodium Overdrive**: every crit leaves amber. A normal enemy standing in amber cannot start an attack for 45 steps, at most every 180 steps. Bosses and elites are not blinded, as with the other relics.

## Decision: effects live in `src/sim/systems/relics/`

One module per effect, two calls in `step()`: after the player acted and at the end of the step. They read the events of the running step instead of adding hooks to attack, skill and damage code. Only shots and projectile blocking need a line in `projectiles.ts`. The memory of the effects ends with the level and is not saved.

The repeat of Mirror Clause comes 8 steps after the hit so that it can be seen as a second swing. The third hit of the halberd goes all around, so its repeat does too.

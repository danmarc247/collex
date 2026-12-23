# Proposal: Death recap

## Why

When K-04 dies the screen shows lifetime kills, depth, best depth, place and streak (`src/game/hud/menus.ts`, `createDead`). It never says what killed the player. With up to 600 enemies on a map, floor hazards and ailments, many deaths look random, and a death the player cannot explain is a death they cannot learn from.

## What Changes

- The simulation keeps the last 10 seconds of damage taken, with source, kind and amount.
- The death screen names the killing blow first, then the three largest damage sources.
- Each entry carries one plain hint: avoided by dodging, reduced by armour, or caused by standing in something.

## Capabilities

### New Capabilities
- `death-recap`: damage history, killing blow, death screen content.

### Modified Capabilities
- None.

## Out of scope

- A combat log during play.
- Changes to the death penalty or the respawn place (the change `arpg-campaign-and-build-depth` was withdrawn on 23 December 2026).

## Impact

- `src/sim/systems/combat.ts` (`hurtPlayer`), ailment and hazard damage calls, `src/game/hudSync.ts`, `src/game/hud/menus.ts`, `src/game/hud/strings.ts`.
- No new package or asset source.

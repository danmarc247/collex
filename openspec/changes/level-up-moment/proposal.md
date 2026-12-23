# Proposal: Level-up moment

## Why

A level-up is silent. `grantXp` in `src/sim/systems/rating.ts` refills health and energy, but sends no event, and its callers ignore the result. The player gets 12 health, 8 % damage and at some levels a new passive or chassis perk, and learns of none of it. `GAME.md` asks that player actions answer on at least two channels; the most important reward of the genre answers on none.

## What Changes

- The simulation reports each level-up with what it unlocked.
- The player sees and hears it at once, without the fight being interrupted.
- Unlocks stay listed until the player has opened the character sheet.

## Capabilities

### New Capabilities
- `level-up-moment`: event, feedback, list of unlocks.

### Modified Capabilities
- None.

## Out of scope

- XP per kill (`campaign-level-pacing`; build that first, otherwise this fires every few seconds).
- Skill points and passives to choose (the plan for it was withdrawn on 23 Dec 2026).

## Open for the owner

- Effect and sound need sign-off from a clip.

## Impact

- `src/sim/systems/rating.ts`, `src/shared/protocol.ts` (event type), `src/engine/audio/sounds.ts` (synthesised sound effect, no music), `src/game/view/fx/`, `src/game/hud/`.
- No new package or asset source.

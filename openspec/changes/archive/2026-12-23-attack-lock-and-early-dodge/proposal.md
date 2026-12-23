# Proposal: Attack lock and early dodge

## Why

Three input problems make the character feel as if it does not listen:

- **Lost dodges.** A dodge cancels only the recovery of a swing and is remembered for 8 steps. The starter halberd is locked for 21 to 27 steps, so a dodge pressed in roughly the first 13 to 19 steps disappears.
- **No lock while holding attack.** The enemy under the cursor is chosen again every frame (`src/game/game.ts`). When it dies or slips aside, the held button turns into a walk into the pack.
- **Left Shift does two things.** It is the default for dodge and for standing still while attacking, so Shift + click rolls first and spends 20 energy. C and Tab are also bound twice.

## What Changes

- A dodge pressed during a swing is always carried out, at the latest when the swing's active part ends.
- A held attack keeps its target and moves on to the next enemy in reach; it does not start walking by itself.
- A tapped attack is remembered during a swing.
- Dodge is Space. Left Shift only stands still. C and Tab get one meaning each.

## Capabilities

### New Capabilities
- `attack-intent`: target lock and remembered inputs.

### Modified Capabilities
- `input-bindings`: *Action map*.

## Out of scope

- The screen for changing keys (`key-rebinding`).
- Skill keys 1 to 4 (`Collex-mnr8`).
- Tuning of movement speed and turning (`hero-movement-and-locomotion-feel`). Its task 1.4 and `Collex-fx6w.3` plan the 8-step dodge memory that this change replaces.

## Open for the owner

- Dodge loses Left Shift as a second key. Players who want it can bind it again.

## Impact

- `src/sim/systems/player.ts`, `src/sim/systems/heroLocomotion.ts`, `src/game/game.ts`, `src/engine/input.ts`, `src/game/hud/index.ts`, `src/game/hud/strings.ts` (controls list).
- No new package or asset source.

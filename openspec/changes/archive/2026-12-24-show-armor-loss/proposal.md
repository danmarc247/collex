# Proposal: Show that armor is reduced

## Why

The slam of the Slag Brute lowers the hero's armor to 65 % for 3 seconds. Nothing in the game says so (Collex-kisy), so the player takes harder hits without knowing why or for how long.

## Decision

- The loss is a chip beside burn, poison and shock, `▼ ARMOR −35% 2.4s`. It is an effect on the hero with a time, and the player already looks there for those.
- The character sheet keeps the full armor. The sheet compares gear, and a number that drops for 3 seconds would make a piece look worse than it is.

## What Changes

- New chip with the share of armor lost and the seconds left. It goes when the time is up, on death and when the hero enters another place.
- The loss itself now ends on death and in another place. Before, up to 3 seconds of it went along into the next Zone.
- New REVIEW jump `armor-loss`: a Slag Brute beside a hero who cannot die.

## Capabilities

### Modified Capabilities
- `hud-widgets`: the chip for lost armor

## Impact

- `src/game/hud/` (new `armorChip.ts`), one REVIEW jump. The code for lowered armor moves into its own module `src/sim/systems/combat/armorShred.ts`. Saves and packages stay as they are.

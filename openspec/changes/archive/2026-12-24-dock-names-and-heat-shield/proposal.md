# Proposal: Names in the dock, and the heat shield beside the heat meter

## Why

Three specs still describe the old bars at the bottom left: written names for health, energy, Compliance and Friction, and written numbers for the last two. The game has shown the compact dock without them since 21 December (Collex-jx6n). The charge of the heat shield was only visible at the counter of Outpost II, not where the shield is used up (Collex-fp8j).

## Decision

- The owner approved the compact dock on 23 December 2026 (`docs/engineering/owner-review.md`, row 17), and its design (`ui-compact-unified-action-dock`) dropped the large bars on purpose. So the specs change, not the look.

## What Changes

- The specs say what the dock does: numbers for health and energy, a thin line for Compliance and Friction, no written names outside the finale. Pointing at a bar gives its name, for the meters also the value. This is new for health and energy.
- While a heat shield is active, the dock shows in the Zones of Sector II for example `SHIELD 32/40 45s`.
- Worn cleats stand behind their count, `CLEATS 4 (20s)` instead of `CLEATS 4 · CLEATS ON 20s`, so that all of it fits into a window 640 wide.
- In the top line every number gets its room first and the bars share the rest. Before, numbers could be cut off.

## Capabilities

### Modified Capabilities
- `hud-widgets`, `rating`, `interface-decay`: names and values of the four bars
- `foundry-and-ferrofluid`: field supplies and heat shield in the dock

## Impact

- `src/game/hud/` (new `shieldReadout.ts`), `src/game/hudSync/sector2.ts`, the REVIEW jump `field-supplies`. No change to the simulation, saves or packages.

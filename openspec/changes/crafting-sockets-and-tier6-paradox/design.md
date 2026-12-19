# Design: crafting-sockets-and-tier6-paradox

## Architecture & Systems
- **src/sim/crafting.ts**: Pure simulation logic for sockets, Lens Gems, Cue Cores, rig calibration (0-15), dubbing affix rerolls, and Tier 6 Paradox affix stat cap overrides.
- **src/sim/schemas.ts**: Zod validation schemas for crafting components and paradox affixes.
- **src/game/hud/CraftingPanel.ts**: UI view for socketing, calibration, and dubbing.

## Skills Applied
- `game-systems`
- `test-strategy`
- `superpowers`

## Why

The owner asked for a check of the colour system and its variants, without losing the serif titles and the glitch effects. Measured on 23 December 2026:

- Item rarity has three palettes. Loot in the world uses the colours of `DESIGN.md`. The bag shows Rare in the shock colour and Legendary in the warning colour. The bounty board uses a third set.
- The interface has 1,251 colours written directly in its styles, in 259 shades. They ignore the High-Contrast skin, so station panels, boss bars and status chips keep their dark lines and grey text there.
- Burn, poison and shock have different colours in the status chips and in the skin.

## What Changes

- The skin file names a colour for every role: surfaces, lines, ink, accents, rarity and status. Both skins define all of them.
- Rarity in the interface equals `TIER_COLORS`, which the world already uses.
- Interface styles take colours from the roles. A unit test rejects direct colours.
- Contrast of both skins is tested.
- Serif titles and glitch effects stay, in both skins, and a test guards them.

## Capabilities

### New Capabilities

- `ui-color-roles` governs colours, skins, and the serif and glitch signature of the HTML interface.

### Modified Capabilities

- `ui-skill-loadout-configurator`: the panel is themed through the `--ui-*` roles. The separate `--skin-*` names had no values and are removed.

## Impact

CSS and inline styles under `src/game/hud`. No new package. No change to the simulation, saves or balance.

Out of scope: canvas drawing (minimap, loader, travel effect), which cannot read CSS roles and keeps its fixed palette, the debug menu, and the flashing-light notice, which appears before a skin is loaded.

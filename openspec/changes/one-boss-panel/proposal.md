## Why

Every boss fight showed two health bars on top of each other: an old bar at the top of the screen and, half over it, the
panel with name, phase, health and stagger. The old bar repeated the name and the health.

## What Changes

- The old bar is gone. The panel is the only bar of a boss.
- The level of the boss, which only the old bar showed, moves into the panel. Its colour says how far the boss is above
  or below the player, as on the nameplates.
- The spec no longer asks for a bar over the head of a boss, because no such bar was drawn.

## Impact

- Specs: `hud-widgets`, `boss-motion-and-edge-light`
- Code: `src/game/hud/floats.ts`, `src/game/hud/bossHud.ts`, `src/game/hudSync/`
- Bead: Collex-9ndw

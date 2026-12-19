## Why

The specs of `first-playable-alpha`, `gameplay-rulebook` and `story-four-acts` were written before Builds 106 to 135. Those builds rebuilt a great deal on purpose: a hexagonal grid instead of square tiles, sci-fi naming, six standard item tiers, XP levels 1 to 99, regional tilesets and much higher enemy density. Much of the code now behaves in ways no spec describes. The owner wants all functional logic of the game described in OpenSpec.

## What Changes

- Add one spec per capability that describes behaviour as built on 19 Dec 2026, with numbers taken from the tuning files. These are documentation specs: the code already satisfies them.
- Correct the older open changes in place where the code deliberately replaced a requirement. Requirements for features that are not built yet stay unchanged.
- No code, no tests and no tuning value changes.

## Capabilities

### New Capabilities

- `hex-grid`: coordinates, neighbours, world bounds, circle versus hex collision
- `navigation`: hex flow field, descent, line of sight
- `level-props`: prop kinds, hit points, breaking, barrel explosions
- `quality-tiers`: device tiers, per-tier look table, prop culling
- `test-hooks`: `window.__game` contract and boot URL parameters
- `regional-tilesets`: what a tileset decides and which one a level gets
- `enemy-ecology`
- `xp-leveling`
- `item-stats`
- `saves-settings`
- `input-bindings`
- `world-map`
- `debug-view`
- `interface-decay`
- `hud-motion`
- `paint-grid`
- `static-debt`
- `item-flavor`
- `feedback-effects`
- `minimap`
- `hud-widgets`
- `boot-and-loader`
- `collapse-ending`
- `music-player`
- `audio-ducking`

### Modified Capabilities

None. Corrections to `level-generation`, `world-rendering`, `audio-ambience`, `game-flow`, `game-loop`, `camera-controls` and `player-movement` are made inside their own open changes.

## Impact

- `openspec/changes/as-built-baseline/` only. Review by the owner; archiving this change makes the described behaviour part of `openspec/specs/`.

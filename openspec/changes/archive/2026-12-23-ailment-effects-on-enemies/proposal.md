## Why

Ailments and combos work in the simulation, but the player cannot see them. A combo deals its damage without
a sign of its own, the slag cloud (3.5 m, 3 s) is invisible, and an enemy that burns looks like any other.

## What Changes

- The ailment and combo events become part of the typed event list. Until now they were pushed through a cast.
- Every combo gets one short effect and one short sound. The slag cloud gets a floor mark with its true
  radius and its remaining time.
- Enemies carry burn, shock, poison and cold on their bodies: a tint and a pattern of its own for each.
- Short BURN, SHOCK and POISON callouts, limited in a crowd.
- One review jump, `combo-effects`.

## Capabilities

### New Capabilities

- `ailment-effects`: how ailments on enemies and their combos are shown and heard.

## Out of scope

- Damage, build-up, durations and boss limits (`enemy-ailment-combos`).
- Ailments on the player, new packages, new assets, recorded sounds.

## Impact

- `src/shared` (event types), `src/sim/observations.ts`, `src/sim/systems/ailmentCombos/`
- `src/game/view/fx/ailments/`, `src/game/view/actors/`, `src/engine/audio/comboSounds.ts`
- Draw calls stay the same per enemy. Look and sound need the owner's sign-off.

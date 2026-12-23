## Why

The Debug console offers 21 template characters: three classes at levels 1, 5, 10, 15, 20, 27 and 30.
Nothing checks that such a character can finish the Zone of its level. A change to gear, skills,
enemies or level layout could make a class unable to win without any test noticing.

## What Changes

- A headless playthrough test creates each template with the same command as the Debug console, enters
  the Zone of its level and plays it to the end: every floor, the Zone boss and the way out.
- The test plays with ordinary actions only: no extra health, no god mode, no skipped enemies.
- Each class at level 30 and the level 1 Optic Marksman run with the normal unit tests. The full set of 21
  runs with `npm run test:playthrough`, in about four minutes.
- **Calm opening.** The first runs showed that every template from level 5 on wins, but unequipped level 1
  characters rarely finish Corroded Noir: groups of enforcers and elites stand at the entrance, and a hit
  without a weapon takes 1 of 275 health off an enforcer. New characters with the starter halberd died there
  too. Within 80 m of the entrance of the first floor, ordinary enemies now take their place.

## Capabilities

### Modified Capabilities

- `debug-view`: template characters can finish the Zone of their level.
- `enemy-ecology`: the first stretch of the campaign holds no enforcers and no elites.

## Impact

- `tests/unit/playthrough/templates/`, `package.json` (one script)
- `src/sim/level/calmOpening.ts`, `CALM_OPENING` in `src/sim/tuning/progression.ts`
- Debug → REVIEW `calm-opening`: the owner judges whether the start is fair and still exciting

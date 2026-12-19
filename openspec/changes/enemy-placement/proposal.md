## Why

The owner wants more enemies, raised step by step: "INCREMENTALLY HAVE MORE ENEMIES IN MAPS, I LIKE HIGHER MOB DENSITY BECAUSE IT REQUIRES COMPLEX WEAPONS" (beads Collex-3qw, Collex-o9u). Until Build 134 the sector spawner dropped random bags of kinds into rooms picked by area: no front line or back line, elites with whatever stood nearby, packs that could merge, nothing on the route to the exit by rule, and kinds taken from three theme weight tables, not from the tileset's species roster (`src/sim/enemies/ecology.ts`), which only the world map and the debug atlas read. Enemies now decide with a Sutra rule tree and steer with Yuka (`enemy-tactics-live`): elites rally their pack, ranged enemies kite, runners flank with 3 or more allies near. Placement should set those behaviours up. Path of Exile is the reference for depth and direction, not a model to copy.

## What Changes

- A new placement module (`src/sim/level/placement.ts`) replaces the old `populate` step of the sector generator, on the same `spawns` RNG stream, so layout, decoration, lights and cave interiors stay as they were.
- The sim learns the sector's tileset with the same rule the view uses (`src/sim/enemies/tilesets.ts`), and every spawn names a species of that tileset's ecology roster (new optional `species` field on spawns). The enemy kind is the species' base kind.
- Packs follow named templates built from roles (front, ranged, runner, heavy, swarm, elite): squad, skirmish, firing line, heavy post, swarm, elite guard, ambush. An elite always has at least 3 escorts within 4 m.
- Position by map logic: a 12 m safe radius around the start and no spawn in line of sight within 20 m of it; packs on every room of the route to the exit; blockers in corridors; up to 3 packs with 8 m between seeds in large chambers; ambushes or treasure guards in dead ends; a watch pack in the exit room; the elite or boss pack before the exit. Members of different packs keep 2 cells apart, so packs do not merge.
- Within a pack, front-line members stand on the side the player comes from and ranged members behind them.
- Density curve as named numbers with comments (`src/sim/level/placementTuning.ts`): rising totals per depth step, more on the second half of the route, larger swarms and more elite packs deeper. The spawn cap rises from 480 to 600.
- Non-elite spawns take their species' health multiplier (swarm 0.18 to 0.25, heavy 2.1 to 2.6); elites and the boss keep their elite and boss health.

## Capabilities

### New Capabilities
- `enemy-placement`: pack templates, sites, safe start, spacing, density curve, tileset species.

### Modified Capabilities
- `enemy-ecology` (as described in `as-built-baseline`): spawn totals and mix, pack composition and placement, Stacks density, and the registry is now read by the spawner.

## Impact

- Code: `src/sim/level/placement.ts`, `src/sim/level/placementTuning.ts` (new), `src/sim/enemies/tilesets.ts` (new), `src/sim/level/generate.ts` (calls the new module; `sectorParams` takes Stacks totals from the curve), `src/sim/level/tuning.ts` (`MAX_SPAWNS` 600), `src/sim/level/schema.ts` (optional `species` on spawns), `src/sim/systems/combat.ts` (`spawnEnemy` takes an optional health multiplier), `src/sim/systems/flow.ts` (passes it from the spawn's species).
- Step time: with every enemy awake, measured before and after (see tasks 5); budget 4 ms.
- Golden level hashes change for every sector entry (spawns are part of the hash); hub and reference stay.
- Tests: `tests/unit/level/placement.test.ts`.
- Not in this change: species speed and scale in the sim, species visuals in the view (the view still picks looks by kind), the `?tileset=` URL override (view only, the sim does not see it).

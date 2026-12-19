## Approach

Three ways were weighed:

1. **Five hand-authored ASCII maps as data (chosen).** Same format and builder as today, so stations, props, lights and tests keep working. The owner's "one time generated" is met by authoring once and committing the result.
2. A generator run once with a fixed seed whose output is committed. More code to keep for no gain: a hub is small and its quality comes from deliberate placement.
3. Generate hubs at run time from the seed. Rejected: the owner asked for fixed maps, and a hub the player returns to should be learnable.

## Decisions

- **One file per hub** (`src/sim/level/hubs/<tileset-id>.ts`) exporting `{ id, map, rooms, links, lights, floor }`. `hubs/index.ts` lists them in installment order. `buildHub(seed, depth)` reads one and runs the existing builder loop.
- **Size:** between 40 by 30 and 64 by 48 cells. Larger than today so each hub reads as a place, small enough to cross in a few seconds.
- **Floor surface** comes from the hub definition (a default surface plus an optional per-region override) and replaces the hard-coded "x >= 24 is concrete" rule.
- **Lights:** the existing rule "more than half the lights are tubes" described the breakroom. It is replaced by a rule every hub can keep: every station has a light within 4 cells.
- **Installment index:** `Math.abs(depth) % 5`, as the view does today. The flow must pass a real value. Which progress value that is has to be read from the sector tileset selection in `src/game/view/level/tilesets.ts` before the flow is changed (task 1.1); the default is the installment of the deepest sector the player has cleared.
- **Seed:** kept in the level record for the schema, ignored by the layout.

## Layout brief per hub

| Hub | Idea | Notes |
|---|---|---|
| projection_sanctuary | Round central floor, consoles on a ring, four arms | ref-15, ref-16; flooded cyan strips as light rivers; gate at the end of the long arm |
| hub_foundry | Long hall with a raised spine and side bays | sodium and crimson light; stations in bays |
| hub_gallery | Three linked galleries around a courtyard | magenta and ultraviolet signs; long sight lines |
| hub_bleach | One wide white room with a colonnade | cold white floods; very few props |
| hub_collapse | The sanctuary plan, broken: rubble, flooded cells, one arm cut off | emergency light; stations still reachable |

## Risks

- The e2e hub screenshot and the hub golden hash change; update them deliberately with the reason.
- A hub with unreachable floor or a blocked station would strand the player: covered by the reachability and free-floor scenarios, run for all five.

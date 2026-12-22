## Why

The owner asked on 19 Dec 2026: "WE STILL NEED ONE TIME GENERATED MAPS FOR THE HUBS BY YOU". Today there is one hub map (`HUB_MAP` in `src/sim/level/hub.ts`, 40 by 30 cells), a fluorescent breakroom from the pre-Build-118 concept. The game has five hub tilesets (sectors I to V) but every one of them is drawn on that same breakroom layout, and the flow always loads the hub with depth 0, so only the first hub tileset is ever seen. The style references ref-15 and ref-16 ask for a dark projection sanctuary, not an office.

## What Changes

- Five fixed hub maps, one per hub tileset: `projection_sanctuary`, `hub_foundry`, `hub_gallery`, `hub_bleach`, `hub_collapse`. Each is authored once by the lead agent and committed as data; nothing is generated at run time and the seed does not change a hub.
- Each map lives in its own file under `src/sim/level/hubs/` in the existing ASCII format (walls, floor, flooded floor, start, props, the seven stations) with its rooms, links and lights. `hub.ts` keeps the builder and loses the map data.
- `buildLevel('hub', seed, depth)` picks the map by sector index, the same index the view already uses for the hub tileset, so map and tileset always agree.
- The flow passes the sector the player has reached when it loads the hub, instead of 0.
- Each hub has its own layout and mood: light kinds and colours come from the hub's own palette, and the first hub follows ref-15 and ref-16 (dark floor, cyan light strips, consoles around a central space).
- The old breakroom map is removed.

Out of scope: new station kinds, NPCs walking in the hub, new props or meshes, hub music (one owner loop per Outpost, `owner-music-loops`), the hub tilesets' materials.

## Capabilities

### New Capabilities
- `hub-maps`: the five fixed hub layouts, how one is chosen, and the rules every hub layout keeps.

### Modified Capabilities

None. (`level-generation` in `first-playable-alpha` has two hub scenarios, "Hub passes the schema" and "Hub grid"; they stay true for every hub.)

## Impact

- Code: `src/sim/level/hub.ts`, new `src/sim/level/hubs/*.ts`, `src/sim/level/index.ts`, the hub load in `src/sim/systems/flow.ts`.
- Tests: `tests/unit/level/level.test.ts` (hub cases run for all five), new `tests/unit/level/hubs.test.ts`; `tests/golden/levels.json` gets one hash per hub; the hub e2e screenshot golden changes.
- Look change: needs the owner's sign-off per hub.
- Bead: `Collex-15i`.

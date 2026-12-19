## Why

Item 5 of the review list in bead `Collex-hw7` ("monumental landmark light walls", medium effort). The room-feeling reference is ref-09: a black room dominated by one huge backlit wall of fine vertical scanlines, a lone dark figure dwarfed by it. ref-17 and ref-19 give the same idea in lilac bloom panels and a white triptych; ref-15 and ref-16 give it as cascading light for the first hub. `style-refs/NOTES.md` turns these into: "rooms should feel stark, clinical, monumental ... giant humming vertical-scanline monochrome light walls / telescreens" and "tall segmented projection-wall panels in selected chambers ... unforgettable visual landmarks and dramatic silhouette backlighting".

What exists today is too small and too few: `createLandmarkAnchor` (`src/game/view/level/stations/landmarkAnchor.ts`) puts one merged GLB at 3.2 m height (under 2 times the hero) near the focal room, and the seven murals in `public/assets/murals/` are only shown in the debug asset gallery (`murals.ts` registers one mural per tileset, no level view draws it). The walls themselves are 2.6 m times `wallHeightScale` (1.0 to 1.32), so nothing in a room is taller than about 3.5 m.

Not covered elsewhere: `six-boss-archetypes` builds the sunlit split-monolith finale (ref-71) for the final tileset, so this change gives that tileset and the fifth hub no light wall. `tileset-dark-floors` and `grittify-brutalist-look` leave the wall rim and the landmark GLB as they are. `tileset-grading` grades colour on the whole frame and does not touch this.

## What Changes

- A new view-only element, the light wall: a thin single-sided panel 9 m tall (5 times the 1.8 m hero) in sectors and 11.7 m in hubs, 8 to 18 m wide, standing in the void just behind the rim of a room's longest straight wall and facing into the room. It shows the tileset's mural, lit from within, with its own light behaviour.
- Placement rules (which rooms, which wall, how far from other light walls), a count per sector (1 to 3) and per hub (1), as a pure deterministic function of the level.
- A table of 21 tilesets: light wall kind, tint, brightness, motion. Four high-key tilesets get an ink slab instead of a light.
- A floor spill (one additive quad per wall, batched), no real light, no shadow, at most 2 extra draw calls for all walls together.

## Capabilities

### New Capabilities
- `landmark-light-walls`: size against the hero, placement, count, per-tileset kind and light behaviour, cost.

### Modified Capabilities
None.

## Out of scope

- The 3.2 m landmark GLB anchor (stays), the finale split monolith (`six-boss-archetypes`), new murals or textures (the seven that exist are reused), real lights, shadows, audio hum (an idea for `game-audio`, not asked here).
- Anything in the simulation: light walls are not in the level data, do not block movement and are not on the minimap.

## Impact

- New: `src/game/view/level/stations/lightWall.ts` (pure placement function and the mesh), `src/game/view/level/stations/lightWallTuning.ts` (tables), tests.
- Changed: `src/game/view/level/index.ts` (create, add to group, dispose), `src/game/view/level/lights/glowDecals.ts` or its quad batch (the spill quads), `src/game/view/level/tuning.ts` (`HERO_HEIGHT_M`), debug view (a list of the light walls of the level).
- Provenance: the seven murals are not listed in `assets-src/SOURCES.md` today; task 1.1 checks and records where they came from before they go on screen (AGENTS.md rule 7).
- Look change: needs the owner's sign-off (rule 13).
- Source bead: `Collex-hw7`, item 5.

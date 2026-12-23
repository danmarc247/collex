## Why

The owner asked for "a great minimap" (bead Collex-7p4). The canvas-2D hex minimap shows fog of war, a sight cone and an exit beacon, but it does not tell chests from vendors, forgets elites once they leave its range, says nothing about awake packs outside its radius, and its M overlay is a fixed 480 px picture with no zoom, pan, legend or way to mark a place. Its look predates the clinical thin-ring radar of the style references (ref-10, ref-11, ref-30, ref-78).

## What Changes

- Classic fog of war on the radar and the overlay (owner, 19 Dec 2026): never seen is pure black; seen before is dimmed and desaturated terrain, walls, stations, exits and crates without enemies or drops; in view (hex line of sight within 15 hexes, walls block) is full brightness with everything. One-cell soft edge unless reduced motion or the minimal tier. The line of sight is a small HUD-side hex line trace in `minimap/fov.ts` with the signature planned for the rot.js `hexFov` in `src/sim/level/rotAdapter.ts`; swap once that exists.
- Distinct icon shapes (not colour alone) for exits, loot crates, stations, NPCs, elites and the boss once seen, anchor rooms, and a player-set waypoint.
- Rooms the player has entered are drawn solid; rooms only seen are drawn as a dot matrix.
- Rim pings point at awake packs outside the radar radius and fade with distance, only for packs in view now or seen awake before (never through black fog).
- The M overlay becomes its own panel: 4 zoom steps (wheel, + and -, buttons), drag to pan, keyboard pan, a legend, a clear-waypoint button.
- Click or Enter on the overlay sets a waypoint on a revealed floor hex. It is a HUD marker only: it does not move the player. A rim pointer on the radar points at it until the player reaches it or clears it.
- Restyle: thin 1 px ring, hairline ticks, rotating cardinal letters, a vector trail of the player's last positions, tabular coordinate readout. Respects reduced motion and text size.
- The radar redraws at most 20 times per second; the fog layer and the overlay map layer are redrawn only when the fog, visited rooms, zoom or pan change.

## Capabilities

### New Capabilities
- `minimap`: what the radar and the full-map overlay show, how they are driven, their budgets.

### Modified Capabilities

None. The `world-map` requirement "Local map" (as-built baseline) still holds: M toggles the overlay, fog reveals 15 hexes. The overlay size is now fitted to the window instead of a fixed 480 px.

## Out of scope

- An objective or quest marker: neither the story module nor the flow module exposes an objective position today. The overlay shows none until one does.
- Moving the player to the waypoint. `Actions.moveTo` exists (click-to-move), but routing it from the HUD needs a new HUD intent and a change in `src/game/game.ts`, and a map-wide path request is a gameplay decision for the owner.
- Cave chambers as points of interest: the level data does not mark which rooms got Labyrinthos interiors.
- The world atlas on N.

## Impact

- Code: `src/game/hud/minimap.ts` (entry), new `src/game/hud/minimap/*` (geometry, data, icons, static layer, radar, overlay, CSS), minimap fields in `src/game/hud/state.ts`, `src/game/hud/index.ts` (initial state, M/Escape keys) and `src/game/hudSync.ts` (read-only copy of rooms, crates, seen elites and boss, awake packs).
- No new package, no new asset.
- Tests: `tests/unit/hud/minimapGeometry.test.ts`, `tests/browser/minimap.browser.test.ts`.

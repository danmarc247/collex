# Proposal: UI Map and Waypoint System

## Why
The existing minimap (`src/game/hud/minimap/`) renders a fixed-scale corner radar and a static-legend tactical overlay, with a 1.2 m waypoint arrival radius and hardcoded canvas colors. Players need a cohesive, skinnable, and expandable navigation suite: a zoomable corner minimap with a clear live heading cone, a flexible `[M]` Large Tactical Map supporting both Diablo-style transparent overlay and full panel modes with Sector/Zone clearance context and interactive legend filters, unified waypoint & rim directional guidance with distance readouts (`42 m`) and 3.5 m auto-clear, and a pluggable `registerMapMarkerProvider(...)` registry so future systems (bounties, shrines, quests, co-op pings) render automatically without modifying core map code.

## What Changes
- **Corner Minimap (`radar.ts`, `minimap.ts`, `minimap.css`)**: Add discrete zoom controls (`[+]` / `[-]`), enhance the live player facing/heading directional cone, skin all frame/disc/fog/marker colors via `--map-*` CSS custom properties, and display the active waypoint distance readout (`42 m`) alongside the rim directional chevron when off-radar.
- **Large Tactical Map (`overlay.ts`, `minimap.css`)**: Add a toggle between **Full Panel** and **Transparent Overlay** (Diablo-style translucent view over live play), display Sector & Zone header (`HudState.place`) plus Clearance progress (`HudState.sectorClearance` or room visit ratio), make the Legend interactive (per-category visibility filters + dynamic provider categories), and support clicking any revealed walkable cell to place/clear a glowing custom waypoint pin.
- **Waypoint & Directional Guidance (`geometry.ts`, `data.ts`, `minimap.ts`, `radar.ts`, `overlay.ts`)**: Unify active waypoint resolution (custom player pin takes priority; falls back to active objective/exit beacon), render the pin on both maps, project a live rim compass chevron + distance readout (`42 m`) when outside the minimap viewport, and auto-clear custom pins within `3.5 m` of the player.
- **Expandable Marker Provider Registry (`registry.ts`, `icons.ts`)**: Expose `registerMapMarkerProvider(provider)` returning an unsubscribe handle so external HUD/game features inject typed markers into both the Corner Minimap and Large Tactical Map under fog-of-war and legend filter rules.

## Capabilities
- `ui-map-and-waypoint-system`: Skinnable corner minimap with zoom and heading cone, dual-mode `[M]` tactical map with clearance header and interactive legend, unified waypoint/rim directional guidance with 3.5 m auto-arrival, and extensible marker provider registry.

## Impact & Dependencies
- **Packages / Assets**: None. Uses existing HTML, CSS custom properties, and Canvas 2D APIs.
- **Layer boundaries**: Strictly HUD-side (`src/game/hud/minimap/*`, `src/game/hud/minimap.ts`). Zero writes to `src/sim`, zero Three.js imports, and zero mutation of ECS state.
- **AGENTS.md compliance**: Fully compliant; no rules broken.

## Out of Scope
- World Sector Atlas (`[N]` cross-sector deployment dialog) and cross-floor fast travel.
- Simulation-side pathfinding/navmesh route lines or auto-walk to waypoint.
- Networked multiplayer ping synchronization (only the local provider hook is defined here).
- Persisting explored fog-of-war or custom waypoints across page reloads / save files.

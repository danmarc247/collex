# Design: Sector IV — Blueprint & Bleached Space

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost Hub `hub_bleach` blueprint catalog management, operator state, and calibration tier progression.
  - Zone environment systems for `white_void`, `schematic_vellum`, and `frost_monolith`: one hazard per zone, see "Zone hazards" below.
  - Deterministic fixed-step updates (1/60 s) for cryo-lock hazards and hub calibration state, decoupled from rendering.
- **Engine / Renderer (`src/engine/` & `threejs-webgpu-tsl`)**:
  - TSL materials for high-key white photometric isolation, CAD wireframe projection lines, and frosted monolithic cryo-refractions.
  - Post-processing glare contrast and wireframe edge detection via TSL passes.
- **HUD (`src/game/` / UI)**:
  - Hub blueprint catalog UI, calibration status panels, and zone hazard meters (glare, cryo-lock freeze status).

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step hazard/hub simulation.
- `threejs-webgpu-tsl`: TSL shaders for high-key lighting, wireframe grids, and frost refraction.
- `ui-input-accessibility`: Outpost Hub blueprint menus and zone HUD indicators.

## Zone hazards (22 Dec 2026)

Problem: the tasks ask for one large, unrelated system per zone, and hazards that are not drawn hurt players without warning (Collex-g8eb).

| Option | For | Against |
|---|---|---|
| A. As first written: breaking struts, rotating platforms, gravity shifts | most varied | six systems; moving floors can lock the player in or open a way out of the level |
| B. One shared pattern, one own effect per zone | one placement, one warning, one place to draw and tune | zones share a rhythm |
| C. No hazards at first | nothing to build | the late zones play like the early ones |

Chosen: **B**, by the coordinator. Rules for all six zones, in `src/sim/systems/lateZoneHazards.ts`:

- A hazard is a circle on the floor. Its cycle is idle, warning (at least 45 steps), active. The floor is never removed and no cell becomes unwalkable.
- Hazards stand in the rooms of the route from start to exit, never near the start, the exit or a station, and never two in one room.
- Damage is a share of the player's maximum health, so it stays right at any level. Dodge frames avoid it.
- **Off in play until they are drawn and the owner has seen them** (`LATE_ZONE_HAZARDS_IN_PLAY`). Tests switch them on per world.
- No hazards in the outposts.

| Zone | Hazard | Effect | Way out |
|---|---|---|---|
| `white_void` | glare flash | one hit and burn buildup at the end of the warning | leave the circle, or stand where a wall hides its centre |
| `schematic_vellum` | drafting grid | every second square of the grid hits, the others are cover; the pattern swaps each time | step onto a square that is not marked |
| `frost_monolith` | cryo field | fills the same chill meter as the wardens: slower, then nearly frozen for 60 steps; no damage | leave the circle |

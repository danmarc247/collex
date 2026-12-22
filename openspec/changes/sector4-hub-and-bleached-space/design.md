# Design: Sector IV — Blueprint & Bleached Space

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost Hub `hub_bleach` blueprint catalog management, operator state, and calibration tier progression.
  - Zone environment systems for `white_void`, `schematic_vellum`, and `frost_monolith`: photometric glare accumulation, CAD wireframe collision grid, cryo-lock freezing hazards, and thermal refraction pacing ticks.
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

## Services of Outpost IV (22 Dec 2026)

Problem: recipes, shop, calibration and standing of Outposts II to V exist as pure functions (`src/sim/economy/outpostServices/`), but only those of Outpost II can be used in play.

| Option | For | Against |
|---|---|---|
| A. A second system with its own blueprint items and calibration tiers, as the task was first written | matches the wording | doubles the recipes and the standing that exist; one more thing to save |
| B. Commands for Outpost IV on the existing functions | small; saves and prices stay as they are | the blueprint catalog is the list of recipes, not something to collect |
| C. One general command for all outposts | least code later | Outpost II has its own commands with a HUD; changing them now touches files in use |

Chosen: **B**, in `src/sim/systems/outpostIVServices.ts`. "Calibration tier" in the task means the standing with the outpost.

- Commands: `outpost4_buy`, `outpost4_craft`, `outpost4_calibrate`, `outpost4_restock`. Each answers with an `outpost_service` event.
- `outpost4Services(sim)` gives the HUD (task 1.6) everything it shows. Until that HUD exists the player cannot reach the services.
- The rarity limit by character level applies, as at the furnace of Outpost II.

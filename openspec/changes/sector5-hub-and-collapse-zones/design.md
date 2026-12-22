# Design: Sector V: Signal Collapse & Outpost Hub

## Architecture & Systems

- **Simulation (`src/sim/`)**:
  - Add `hubCollapse` system and traits managing structural integrity, tensile fracture simulation for `splintered_web`, ring rotation/orbit math for `astrolabe_abyss`, neural surge timers for `synaptic_cortex`, and fluid pressure/conduction logic for `wet_room_finale`.
- **Renderer & View (`src/game/view/`, `src/engine/`)**:
  - Extend TSL materials and hazard renderers to visualize fractured struts, rotating rings, neural arcs, and water flooding.
- **Skills**:
  - `game-systems`, `threejs-webgpu-tsl`, `superpowers`.

## The route through Sector V (22 Dec 2026, `Collex-dfz0`)

Sectors IV and V share one module; the options and the reasons are in `sector4-hub-and-bleached-space/design.md`, "The route through Sectors IV and V".

The way into `wet_room_finale` is not a floor of that module: it calls `finaleGateMissing` and `enterFinale` from the `act4-finale` change. The simulation cannot read the story, so the command carries what the story knows, and the simulation checks level and Zones itself.

# Design: Sector V: Signal Collapse & Outpost Hub

## Architecture & Systems

- **Simulation (`src/sim/`)**:
  - Add `hubCollapse` system and traits managing structural integrity, one hazard per zone for `splintered_web`, `astrolabe_abyss` and `synaptic_cortex` (see "Zone hazards" below), and fluid pressure/conduction logic for `wet_room_finale`.
- **Renderer & View (`src/game/view/`, `src/engine/`)**:
  - Extend TSL materials and hazard renderers to visualize breaking floor, ring beams, neural arcs, and water flooding.
- **Skills**:
  - `game-systems`, `threejs-webgpu-tsl`, `superpowers`.

## Zone hazards (22 Dec 2026)

The three collapse zones use the shared hazard pattern of Sector IV. Options, choice and common rules: `sector4-hub-and-bleached-space/design.md`, "Zone hazards". It replaces the breaking struts, rotating platforms and gravity shifts first planned here, because moving or missing floor can lock the player in. How they are drawn: the same file, "Drawing the hazards".

| Zone | Hazard | Effect | Way out |
|---|---|---|---|
| `splintered_web` | overloaded floor | stepping on it starts the warning; then it breaks: one hit, and slow ground for 180 steps | step off during the warning |
| `astrolabe_abyss` | ring beam | a ring grows from the centre to the edge and hits once where it passes | dodge through it, or leave the circle |
| `synaptic_cortex` | synaptic surge | three pulses, each with little damage and shock buildup | leave the circle |

## The route through Sector V (22 Dec 2026, `Collex-dfz0`)

Sectors IV and V share one module; the options and the reasons are in `sector4-hub-and-bleached-space/design.md`, "The route through Sectors IV and V".

The way into `wet_room_finale` is not a floor of that module: it calls `finaleGateMissing` and `enterFinale` from the `act4-finale` change. The simulation cannot read the story, so the command carries what the story knows, and the simulation checks level and Zones itself.

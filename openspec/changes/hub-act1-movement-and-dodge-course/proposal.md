# Proposal: Industrial Locomotion & Footing Test Lane in Outpost-04

## Why
Outpost-04 (`projection_sanctuary`) needs a dedicated, gritty industrial testing environment for player movement feel, traction surfaces, slip-sliding mechanics, and timed sprint runs as specified in `sector1_polish_plan.md` (`hero-movement-and-locomotion-feel`).

## What Changes
- Adds a perimeter **Locomotion & Footing Test Lane** inside Outpost-04 featuring four distinct surface traction strips: dry concrete, wet asphalt, cyan industrial paint strip, and ochre ferrofluid spill.
- Places angled hex-bollard slalom posts for diagonal wall tangential sliding and hex-corner gliding.
- Implements an optional timed sprint gate (`src/sim/systems/hubSprintGate.ts`) with deterministic tick-count measurement, wall LED board best-tick display, and dodge-afterimage trail visibility.
- Ensures pure-sim deterministic state and read-only WebGPU/TSL lane markings compatible with `?forceWebGL=1`.

## Capabilities Touched
- `hub-movement-course`

## Impact
- Expands Outpost-04 layout with a self-contained testing lane.
- Zero impact on core combat rules or unrelated systems.

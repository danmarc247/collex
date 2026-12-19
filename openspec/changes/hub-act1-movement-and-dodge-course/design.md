# Design: Industrial Locomotion & Footing Test Lane

## Architecture & Mechanics
- **Surface Strips**: Implemented in `src/sim/systems/hubMovementCourse.ts` using axis-aligned bounding boxes or grid cells in Outpost-04 that apply distinct friction and acceleration multipliers to player movement state.
- **Slalom Posts**: Hex-bollard colliders placed in a slalom layout, ensuring smooth tangential sliding without snagging on sharp corners.
- **Timed Sprint Gate**: `src/sim/systems/hubSprintGate.ts` records tick start on gate entry and tick completion on exit. Pure deterministic counter (`tickCount`), no wall-clock timers (`Date.now()`).
- **Visuals**: WebGPU/TSL shaders for lane markings, ferrofluid iridescence, and dodge afterimage trails, fully supporting `?forceWebGL=1`.

## Trade-offs & Decisions
- Pure simulation logic in `src/sim/` with zero dependency on Three.js or DOM, keeping physics/movement strictly deterministic.
- Minimalist industrial aesthetic matching Outpost-04's projection sanctuary theme.

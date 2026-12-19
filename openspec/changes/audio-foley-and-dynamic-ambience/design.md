# Design: Audio Foley & Dynamic Ambience

## Applied Skills
- `game-audio`: Sound effects, music, ambience, spatial 3D audio, Web Audio API / Tone.js integration.
- `game-systems`: ECS audio trigger components and fixed-step event emissions.

## System Changes
- `src/sim/`: Add audio event triggers and surface material properties.
- `src/engine/`: Add audio manager, 14-surface foley synthesizer/sampler, spatial mixer, and ambience bed crossfader.
- `src/game/`: Wire audio subsystem hooks into game boot and ECS tick loop.

Refer to `AGENTS.md` for architectural rules regarding pure simulation logic (`src/sim` has no audio or DOM imports) versus engine renderer/audio code.

# Proposal: Hero Movement and Locomotion Feel

## Why

Following every hex centre can make the hero zigzag. Movement, dodge feedback and foot placement should stay consistent across input devices and rendering backends.

## What Changes

- **Crisp Motion & Hex Corner-Sliding (`src/sim/`)**: Asymmetric snap-start acceleration and zero-overshoot dry braking, direction-preserving micro-turns, sharp reversal pivots, and exact circle-against-hexagon pushes in `moveCircle` so K-04 never snags on 60/120-degree wall corners.
- **Input-buffered dodge and ghost trail**: 8-step dodge buffer across attack active frames and late cooldowns, cancel into attack recovery, cooldown shown in the HUD, and `three/tsl` afterimages at fixed steps of the roll on `mid+` tiers.
- **Ground clicks** use deterministic hex shortcuts in the simulation. Directional input takes priority immediately.
- **Paint traction and step sounds**: cyan paint speeds up, ochre slows down, every other floor feels the same. Left and right steps alternate and differ slightly in pitch.
- **Locomotion Blending, Lean & Foot IK Grounding (`src/game/view/actors/`)**: Velocity-matched stride rate, damped turn-bank & acceleration lean on `rig.lean` (suppressed under `reducedMotion`), smooth stop-plant stride blend, and `HeroSkeleton` foot IK grounding.

## Capabilities

### New Capabilities
- `hero-locomotion`: Deterministic crisp player movement ramps, sliding along hex walls, input-buffered dodge-rolls with TSL afterimages and HUD cooldown, hybrid WASD + smooth click-to-move, paint traction with left and right step sounds, and lean/IK locomotion blending.

### Modified Capabilities
- None.

## Out of Scope

- New packages or external assets.
- Enemy steering/pathfinding overhaul (enemies retain existing flow-field/Yuka steering).
- Touch virtual joysticks (excluded by `GAME.md`).

## Impact

- Simulation: `src/sim/systems/player.ts`, `heroLocomotion.ts`, `playerTraction.ts`, `swingInput.ts`, `footfalls.ts`, `clickDirection.ts`, `collide.ts`, `src/sim/tuning/player.ts`.
- Engine and game: `src/engine/audio/`, `src/game/view/actors/`, `src/game/hudSync/`, `src/game/hud/`.

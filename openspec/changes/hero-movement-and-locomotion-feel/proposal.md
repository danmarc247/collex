# Proposal: Hero Movement and Locomotion Feel

## Why

Unit K-04's current movement uses a uniform linear velocity step (`PLAYER.accelSteps = 2`), drops early dodge inputs during attack swings, leaves the built `three-pathfinding` NavMesh unused in favour of hex-center zig-zags, omits surface traction differences (asphalt vs. ferrofluid) and HUD dodge cooldown feedback, and lacks turn-lean and stop-plant animation polish. Upgrading locomotion across simulation, navigation, audio foley, HUD, and rig rendering delivers crisp, top-tier action-RPG responsiveness.

## What Changes

- **Crisp Motion & Hex Corner-Sliding (`src/sim/`)**: Asymmetric snap-start acceleration and zero-overshoot dry braking, direction-preserving micro-turns, sharp reversal pivots, and tangential velocity projection + hex-vertex corner-glide in `moveCircle` so K-04 never snags on 60/120-degree wall corners.
- **Input-Buffered Dodge & TSL Ghost Trail (`src/sim/`, `src/game/`)**: 8-step dodge input buffer across attack active frames and late cooldowns, attack-recovery cancel window, energy/i-frame/cooldown telemetry in `snapshot()` and HUD cooldown indicator, plus dodge-phase-locked `three/tsl` Fresnel afterimages on `mid+` tiers.
- **Hybrid WASD + NavMesh Funnel Click-to-Move (`src/engine/`, `src/game/`, `src/sim/`)**: Wire `three-pathfinding` NavMesh funnel smoothing in the browser with pure-sim `lineOfSight` string-pulling fallback, continuous LMB click-hold follow, and zero-lag same-step WASD/stick override.
- **Surface Traction, Paint Synergies & Stride Foley (`src/sim/`, `src/engine/audio/`)**: `SURFACE_TRACTION` table (wet asphalt subtle momentum, cyan paint speed/accel boost, ferrofluid & ochre drag) and alternating left/right stride-phase `step` events driving procedural Web Audio foley.
- **Locomotion Blending, Lean & Foot IK Grounding (`src/game/view/actors/`)**: Velocity-matched stride rate, damped turn-bank & acceleration lean on `rig.lean` (suppressed under `reducedMotion`), smooth stop-plant stride blend, and `HeroSkeleton` foot IK grounding.

## Capabilities

### New Capabilities
- `hero-locomotion`: Deterministic crisp player movement ramps, tangential hex-wall corner-sliding, input-buffered dodge-rolls with TSL afterimages and HUD cooldown, hybrid WASD + funnel click-to-move, surface/paint traction with stride-synced foley, and lean/IK locomotion blending.

### Modified Capabilities
- None.

## Out of Scope

- New npm packages or external audio/model assets (uses existing `koota`, `three/webgpu`, `three/tsl`, `three-pathfinding`, and procedural `zzfx`/Web Audio foley).
- Enemy steering/pathfinding overhaul (enemies retain existing flow-field/Yuka steering).
- Touch virtual joysticks (excluded by `GAME.md`).

## Impact

- Pure simulation: `src/sim/tuning.ts`, `src/sim/actions.ts`, `src/sim/events.ts`, `src/sim/systems/internal.ts`, `src/sim/systems/collide.ts`, `src/sim/systems/player.ts`, `src/sim/summary.ts` (zero `three` or DOM imports; adheres to all rules in `AGENTS.md`).
- Engine & game: `src/engine/audio/sounds.ts`, `src/game/view/level/index.ts`, `src/game/game.ts`, `src/game/hud/state.ts`, `src/game/hudSync.ts`, `src/game/hud/`, `src/game/view/actors/`.

# Design: Combat Feel, Hitstop, and Telegraphs

## Governing Rules & Applicable Skills
- Binding rules: [AGENTS.md](../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only).
- Applicable skills: `game-systems`, `threejs-webgpu-tsl`, `game-feel`, `ui-input-accessibility`.

## Architecture & File Map
### 1. Simulation (`src/sim/`)
- **`src/sim/systems/combat.ts`**: Add weapon hitstop window tracking (`hitstopRemainingSteps`) and input buffering / dodge-cancel frame windows in player input handling.
- **`src/sim/traits.ts`**: Add hitstop state and input buffer queue fields.
- **`src/sim/summary.ts`**: Expose combat feel telemetry in `snapshot()`.

### 2. Rendering & View (`src/game/view/`)
- **`src/game/view/camera/cameraKick.ts`** (new): Spring-damper directional micro-camera kick driven by hit events.
- **`src/game/view/fx/telegraphLines.ts`** (new): TSL-animated mesh-line enemy/boss attack telegraph cones with reduced-motion static fallback checking settings.

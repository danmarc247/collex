# Design: Hero Movement and Locomotion Feel

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity, no other-game references).
- Applicable skills in `.agents/skills/`:
  - `game-feel` (input-to-response `<= 2` frames, asymmetric ramps, attack-cancel windows, lean & stop-plant, camera/audio/particle channels)
  - `game-systems` (ECS traits, deterministic fixed-step simulation, `NavGrid` + `Actions` contract)
  - `threejs-webgpu-tsl` (TSL Fresnel afterimage `MeshBasicNodeMaterial`, WebGL 2 fallback parity)
  - `game-audio` (pure procedural Web Audio / ZzFX footstep foley synced to stride phase)
  - `ui-input-accessibility` (HTML/CSS HUD dodge cooldown indicator, `reducedMotion` lean bypass, WCAG AA contrast)
  - `test-strategy`, `verify-game`, `review-loop` (unit tests, Chromium browser tests, `npm run verify`, clip & gallery for owner sign-off)

## Architecture & File Map

### 1. Simulation (`src/sim/` — zero `three`, zero DOM)

- **`src/sim/tuning.ts`**:
  - Refine `PLAYER` locomotion constants: `startSnapShare: 0.58` (step-1 burst), `accelSteps: 3`, `decelSteps: 3`, `stopEpsilon: 0.05`, `pivotBrakeMult: 2.2` (sharp reversal > 90 deg), `cornerGlideNudge: 0.14`, `turnRate: 42`.
  - Add `DODGE.bufferSteps = 8` (`~133 ms` input buffer across active attack frames and late cooldowns) and `DODGE.cooldownMax` helper reference.
  - Add `SURFACE_TRACTION` table keyed by `Surface` (`ASPHALT`: `decelMult: 0.78, accelMult: 0.96, speedMult: 1.0`; `CONCRETE`: `1 / 1 / 1`; `GRATE`: `1 / 1 / 1`; `LINOLEUM`: `0.92 / 1.0 / 1.04`; `FLOODED`: `1.15 / 0.85 / 0.88`; `PLYWOOD`: `1 / 1 / 1`) plus `FERROFLUID_TRACTION` (`speedMult: 0.68, accelMult: 0.65, decelMult: 1.25`) and `PAINT_TRACTION` (`CYAN`: `speedMult: 1.25, accelMult: 1.2`; `OCHRE`: `speedMult: 0.6, accelMult: 0.68, decelMult: 1.2`).
- **`src/sim/actions.ts` & `src/sim/systems/internal.ts`**:
  - Extend `Actions` with optional `moveWaypoints?: { x: number; z: number }[] | null` (supplied by browser NavMesh funnel pathing when available; `null`/omitted in headless tests).
  - Extend `PlayerScratch` with `dodgeBufferSteps: number`, `strideFoot: 'l' | 'r'`, `movePath: { x: number; z: number }[]`, and `movePathGoal: { x: number; z: number }`.
- **`src/sim/events.ts`**:
  - Extend `step` `SimEvent` with `foot: 'l' | 'r'`, `speed: number`, and `ferrofluid: boolean` so audio and FX stay synchronized to alternating left/right stride phases.
- **`src/sim/systems/collide.ts`**:
  - Update `moveCircle` to accept an optional `outNormal?: { nx: number; nz: number; hit: boolean }` output parameter populated from the resolved hex edge/corner push vector (`pushCircleOutOfHex`).
  - Keep existing callers compatible and export `slideAlongWall` / corner-probe helpers so `playerStep` projects residual velocity onto the wall tangent `v - min(0, dot(v, n)) * n` and applies a deterministic corner-glide nudge when brushing a hex vertex by `<= 0.25` m with clear tangential space.
- **`src/sim/systems/player.ts`**:
  - **Asymmetric ramps & micro-turn blend**:
    - On start from near-rest (`speed < stopEpsilon`), immediately jump to `startSnapShare * top` on step 1, ramping to `top` within `accelSteps` (`3` steps).
    - When turning smoothly (`dot(velDir, inputDir) >= 0`), rotate velocity toward `inputDir` preserving speed (`>= 90%` on 30-degree micro-turns); when reversing (`dot < 0`), apply `pivotBrakeMult` so K-04 pivots sharply without wide parabolic drift.
    - When input drops to zero, decelerate scaled by `surfaceTraction.decelMult` and snap `vel` to `{ x: 0, z: 0 }` below `stopEpsilon` (`0.05` m/s) for zero dry-floor ice-skating.
  - **Input-buffered dodge & cancel window**:
    - Latch `actions.dodge` into `sim.p.dodgeBufferSteps = DODGE.bufferSteps` on press; decrement each step until consumed or expired.
    - Consume buffer immediately whenever `P.energy >= DODGE.cost && P.dodgeCooldown === 0 && P.state !== 'dodge' && (P.state !== 'attack' || inRecovery)` (firing on the exact first step of `windup + active` recovery).
  - **Pure-sim funnel string-pulling**:
    - When `actions.moveWaypoints` is provided by `game.ts`, follow its smoothed waypoints; otherwise, when `actions.moveTo` is set in headless/fallback mode, extract a hex path via `moveField` and string-pull consecutive waypoints using `lineOfSight(sim.nav, sim.level, ...)` so click-to-move cuts straight across open diagonals around corners.
    - Any non-zero `moveX`/`moveZ` immediately clears `actions.moveTo`, `actions.moveWaypoints`, and `sim.p.movePath` on that exact step.
  - **Surface/paint traction & alternating stride foley**:
    - Resolve active cell surface + `PaintGrid` + `ferrofluid_forge` flooded detection; apply speed/accel/decel multipliers; alternate `sim.p.strideFoot` (`'l'` <-> `'r'`) on each `PLAYER.stride` crossing and emit enriched `step` events.
- **`src/sim/summary.ts`**:
  - Expose `dodgeCooldown`, `dodgeCooldownMax`, `iframes`, and `dodgeBufferSteps` on `SimSummary.player` (read-only snapshot for tests and HUD).

### 2. Engine (`src/engine/` — WebGPU/TSL & Web Audio only)

- **`src/engine/navigation/pathfinder.ts`**:
  - Keep `createNavPathfinder` funnel smoothing (`three-pathfinding`), adding fast `clampToNav(x, z)` / `findPath` reuse without per-frame allocations when click-holding.
- **`src/engine/audio/sounds.ts`**:
  - Add `step_ferrofluid` procedural foley patch (viscous low-pass magnetic squelch + dampened boot thud) and subtle left/right micro-pitch alternation using `e.foot` and `e.speed` scaling in `AudioEngine`.

### 3. Game View & HUD (`src/game/`)

- **`src/game/view/level/index.ts` & `src/game/game.ts`**:
  - Expose `navFindPath(startX, startZ, endX, endZ)` from `LevelView` (`createNavPathfinder` already built per level!).
  - In `readInput()`, when LMB is held or clicked for movement, query `navFindPath` (re-queried only when target shifts `> 0.4` m or every 6 frames) and pass `actions.moveWaypoints`; clear `actions.moveTo`, `actions.moveWaypoints`, and `pendingStationClick` instantaneously when WASD/left-stick input is non-zero.
- **`src/game/view/actors/afterimage.ts` & `src/game/view/actors/rematerial.ts`**:
  - Spawn ghosts at deterministic dodge-phase steps (`stateSteps` `1, 4, 7, 10`) instead of `tick % 4 === 0`, using TSL Fresnel `MeshBasicNodeMaterial` (`createGhostMaterial`) on `mid`/`high`/`ultra` tiers and suppressing on `low`/`minimal`.
- **`src/game/view/actors/index.ts`, `animate.ts`, `hero-rig.ts`, `tuning.ts`**:
  - Compute damped turn angular velocity and forward acceleration in `ActorsView` to drive `rig.lean.rotation.z` (lateral bank) and `rig.lean.rotation.x` (forward pitch), bypassed cleanly when `ctx.reducedMotion` is true.
  - Smooth `rig.stride` toward `0` during stop-plant deceleration (`animatePlayer`) while `HeroSkeleton.lowestContact()` keeps the planted boot sole at `y = 0`.
  - Never mutate ECS state during view sync.
- **`src/game/hud/state.ts`, `src/game/hudSync.ts`, HUD widget & `hud.css`**:
  - Add `dodgeCooldown`, `dodgeCooldownMax`, `dodgeReady` (`energy >= DODGE.cost && dodgeCooldown === 0`) to `HudState` and render a compact WCAG-AA dodge readiness/cooldown gauge next to the energy bar.

## Data Flow

```text
Input (WASD / LMB hold / Dodge buffer) + LevelView.navFindPath()
  -> Actions { moveX, moveZ, moveTo, moveWaypoints, dodge }
  -> step() -> playerStep():
       - WASD instant override or funnel waypoint steer
       - Surface/Paint traction + asymmetric accel/pivot/dry-stop
       - moveCircle() normal -> tangential slide & hex-corner nudge
       - 8-step dodge buffer + attack-recovery cancel + i-frames
       - Alternating L/R stride phase -> SimEvent 'step' / 'dodge'
  -> ActorsView (lean, stop-plant, foot IK, TSL afterimages) + AudioEngine (foley) + HudSync (dodge cooldown)
```

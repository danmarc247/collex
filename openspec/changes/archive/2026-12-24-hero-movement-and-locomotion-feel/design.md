# Design: Hero Movement and Locomotion Feel

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity, no other-game references).
- Applicable skills in `.agents/skills/`:
  - `game-feel` (input-to-response `<= 2` frames, asymmetric ramps, attack-cancel windows, lean & stop-plant, camera/audio/particle channels)
  - `game-systems` (ECS traits, deterministic fixed-step simulation, `NavGrid` + `Actions` contract)
  - `threejs-webgpu-tsl` (TSL Fresnel afterimage `MeshBasicNodeMaterial`, WebGL 2 fallback parity)
  - `game-audio` (step sounds synced to the foot)
  - `ui-input-accessibility` (HTML/CSS HUD dodge cooldown indicator, `reducedMotion` lean bypass, WCAG AA contrast)
  - `test-strategy`, `verify-game`, `review-loop` (unit tests, Chromium browser tests, `npm run verify`, clip & gallery for owner sign-off)

## File map

- `src/sim/systems/heroLocomotion.ts`: speed ramp, turns, reversals, dodge buffer. `src/sim/tuning/player.ts`: speed, dodge and energy numbers.
- `src/sim/systems/player.ts`: order of the player step. `playerTraction.ts`: paint. `swingInput.ts`: dodge and attack presses during a swing. `clickDirection.ts`: ground clicks. `footfalls.ts`: `step` events with the foot. `collide.ts`: `moveCircle` pushes the circle out of the exact hexagon.
- `src/engine/audio/sounds/routing.ts`: `pitchFor` gives a left step 0.94 and a right step 1.06 of the normal speed. The random share of the step sounds went from 0.12 (grate 0.1) to 0.05, so the two feet never overlap and the total range stays about the same.
- `src/game/view/actors/afterimage.ts`: `update()` takes the step of the running roll. It counts passed ghost moments instead of comparing the exact step, so 30 pictures per second lose no ghost.
- `src/game/view/actors/heroLean.ts`: lean. `src/game/hud/actionDock.ts`: cooldown sweep.

## Withdrawn on 2026-12-23

The owner accepted the current movement speed and feel, so tasks that would change it were removed.

- **Momentum on wet asphalt.** It contradicts the two-step stop of the rulebook (`player-movement`), and the game never had it for the player.
- **Ferrofluid drag for the player and `step_ferrofluid`.** Flooded floors already have their own step sound, and coolant and ochre paint already slow the player. The traction table stays because enemies use it.
- **`dodgeCooldown`, `dodgeCooldownMax`, `iframes` and `dodgeBufferSteps` in the snapshot.** Nothing would read them. Tests read the player's traits, the HUD has `dodgeCooldownPct`.
- **`speed` and `ferrofluid` on `step` events.** No sound or effect needs them.
- **Separate corner-glide helper** (Collex-vgu4). It was never called, and a live test shows that `moveCircle` is enough.
- **`heroLocomotion.browser.test.ts`.** The existing browser tests already cover its scenarios.

## Data Flow

```text
Input (WASD / LMB hold / Dodge buffer)
  -> Actions { moveX, moveZ, moveTo, dodge }
  -> step() -> playerStep():
       - WASD instant override or hex field steering
       - Paint traction + asymmetric accel/pivot/dry-stop
       - moveCircle() -> slide along walls and past corners
       - 8-step dodge buffer + attack-recovery cancel + i-frames
       - Alternating L/R stride phase -> SimEvent 'step' / 'dodge'
  -> ActorsView (lean, stop-plant, foot IK, TSL afterimages) + AudioEngine (foley) + HudSync (dodge cooldown)
```

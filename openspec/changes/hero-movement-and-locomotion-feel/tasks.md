# Tasks: Hero Movement and Locomotion Feel

## 1. Pure Simulation Locomotion (`src/sim/`)
- [ ] 1.1 Update `src/sim/tuning.ts` with asymmetric `PLAYER` ramp/pivot/corner-glide constants, `DODGE.bufferSteps`, `SURFACE_TRACTION`, `FERROFLUID_TRACTION`, and `PAINT_TRACTION`; extend `Actions` (`src/sim/actions.ts`), `PlayerScratch` (`src/sim/systems/internal.ts`), and `step` `SimEvent` (`src/sim/events.ts`).
- [ ] 1.2 Upgrade `moveCircle` in `src/sim/systems/collide.ts` to report resolved hex contact normals and export tangential slide + hex-vertex corner-glide helpers.
- [ ] 1.3 Upgrade `playerStep` in `src/sim/systems/player.ts` for snappy step-1 acceleration, dry-floor zero-overshoot stop, speed-preserving micro-turns, sharp reversal pivots, tangential wall/corner sliding, and surface/paint/ferrofluid traction with alternating `'l'`/`'r'` stride `step` events.
- [ ] 1.4 Implement 8-step `dodgeBufferSteps` and attack-recovery cancel in `src/sim/systems/player.ts`, plus pure-sim `lineOfSight` string-pulling for `moveTo` and instant WASD override; expose `dodgeCooldown`, `dodgeCooldownMax`, `iframes`, and `dodgeBufferSteps` in `src/sim/summary.ts`.

## 2. Navigation, Foley Audio, Rig Blending & HUD (`src/engine/`, `src/game/`)
- [ ] 2.1 Expose `navFindPath` from `src/game/view/level/index.ts` (`three-pathfinding` NavMesh) and wire continuous LMB funnel click-hold pathing + same-frame WASD cancel in `src/game/game.ts`.
- [ ] 2.2 Add `step_ferrofluid` procedural foley and alternating `'l'`/`'r'` stride pitch/speed modulation in `src/engine/audio/sounds.ts` and `src/engine/audio/engine.ts`.
- [ ] 2.3 Update `Afterimages` (`src/game/view/actors/afterimage.ts`) to spawn at deterministic dodge-phase `stateSteps` (`1, 4, 7, 10`) on `mid+` tiers (`three/tsl` `MeshBasicNodeMaterial`), suppressed on `low`/`minimal`.
- [ ] 2.4 Add damped turn-bank & acceleration `rig.lean` (`reducedMotion`-safe), smooth stop-plant stride blend, and foot IK grounding polish in `src/game/view/actors/index.ts`, `animate.ts`, and `hero-rig.ts`.
- [ ] 2.5 Expose `dodgeCooldown`, `dodgeCooldownMax`, and `dodgeReady` in `src/game/hud/state.ts` and `src/game/hudSync.ts`, and render the WCAG-AA dodge cooldown indicator in the HUD.

## 3. Scenario Tests & Verification
- [ ] 3.1 Unit test `tests/unit/sim/heroLocomotion.test.ts`: snappy start & dry stop, micro-turn speed retention vs. 180-deg pivot, diagonal wall tangential slide & hex-corner glide, 8-step buffered dodge attack-cancel, dodge energy/i-frames/cooldown, string-pulled click-to-move & instant WASD override, wet asphalt momentum, ferrofluid/ochre drag, cyan paint boost, and alternating L/R stride `step` events.
- [ ] 3.2 Browser test `tests/browser/heroLocomotion.browser.test.ts`: verify TSL afterimage ghost spawning on `mid`+ vs `0` on `low` (`?forceWebGL=1`), damped `rig.lean` response with `reducedMotion` off/on, read-only render sync (no ECS mutation), `HeroSkeleton` foot IK grounding during walk/stop-plant, and HUD `dodgeCooldownPct` state sync.
- [ ] 3.3 Run `npm run verify` and capture fixed-camera screenshots and gameplay clip of dodge afterimages, corner-sliding, and lean/stop-plant for owner review; reconcile `verification.md`.

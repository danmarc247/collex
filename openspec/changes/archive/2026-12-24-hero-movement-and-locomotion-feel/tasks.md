# Tasks: Hero Movement and Locomotion Feel

## 1. Pure Simulation Locomotion (`src/sim/`)
- [x] 1.1 Ramp, pivot and traction constants in `src/sim/systems/heroLocomotion.ts` and `src/sim/tuning/player.ts`; `step` events carry the foot.
- [x] 1.2 `moveCircle` in `src/sim/systems/collide.ts` slides along walls and past corners against the exact hexagon. The separate corner-glide helper was withdrawn on 2026-12-23 (Collex-vgu4).
- [x] 1.3 `playerStep` with quick start, two-step stop, micro-turns, sharp reversals, wall sliding, paint traction and alternating `'l'`/`'r'` `step` events. Momentum on wet asphalt and ferrofluid drag for the player were withdrawn, see design.md.
- [x] 1.4 8-step dodge buffer and cancel into attack recovery (`src/sim/systems/swingInput.ts`), smooth `moveTo` and instant override by direction keys. Extra snapshot fields were withdrawn, see design.md.

## 2. Navigation, Foley Audio, Rig Blending & HUD (`src/engine/`, `src/game/`)
- [x] 2.1 Smooth continuous ground clicks in the fixed-step simulation and verify same-step directional cancellation and legacy replay compatibility.
- [x] 2.2 Left and right steps differ in pitch (`pitchFor` in `src/engine/audio/sounds/routing.ts`). Debug → REVIEW `step-sounds`. `step_ferrofluid` was withdrawn, see design.md.
- [x] 2.3 Afterimages follow the steps of the roll (`1, 4, 7, 10`) in play, `mid` tier and up; the old fallback by game tick is removed.
- [x] 2.4 Slight lean of K-04 into turns and acceleration (`src/game/view/actors/heroLean.ts`), none with reduced motion; the stop stays grounded. Debug → REVIEW `hero-lean`.
- [x] 2.5 Show `dodgeCooldownPct` on the dodge button (`src/game/hud/actionDock.ts`) with the sweep of the skill buttons, beside the dimmed button and its icon.

## 3. Scenario Tests & Verification
- [x] 3.1 Unit tests: `heroLocomotion.test.ts` (start, stop, turns, wall and corner sliding, asphalt, dodge buffer) and `rulebook-loop-movement.test.ts` (energy, click-to-move, override, paint, feet).
- [x] 3.2 Browser tests, in the files that already covered the area: `actors.browser.test.ts` (ghosts by tier and step, lean, foot grounding), `dodgeSweep.browser.test.ts` (cooldown on the button), `audio.browser.test.ts` (left and right steps).
- [x] 3.3 Run `npm run verify`; the owner judges lean, step sounds and afterimages (Debug → REVIEW). — accepted for now without the owner's look on 2026-12-24; tested and pushed in a1b53d19

# Verification Traceability: hero-movement-and-locomotion-feel

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.2):
- Unit suite: `heroLocomotion.test.ts` (accel/decel ramps, micro-turns, tangential wall/corner sliding, dodge input buffer & cancel, string-pulled click-to-move & WASD override, surface/paint traction, alternating L/R stride foley events)
- Browser suite: `heroLocomotion.browser.test.ts` (TSL afterimage ghosts by tier, `?forceWebGL=1`, `rig.lean` & `reducedMotion`, foot IK grounding, read-only render sync, HUD dodge cooldown indicator)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Snappy acceleration start and crisp dry-floor stop | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — snappy start reaches >= 55% on step 1 and 100% within 3 steps, then dry-stops with zero overshoot |
| Micro-turn preserves speed while sharp reversal pivots cleanly | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — 30-degree micro-turn retains >= 90% speed while 180-degree reversal pivots faster than linear clamp |
| Diagonal wall contact preserves tangential glide speed | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — projectTangentialSlide preserves tangential speed on 30-deg grazing wall contact |
| Brushing a hex wall corner glides smoothly past without snagging | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — computeHexCornerGlide steers cleanly past <= 0.25 m vertex clips without snagging |
| Buffered dodge during attack active frames cancels immediately into recovery | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — stepDodgeBuffer buffers for 8 steps, cancels immediately into attack recovery, and expires cleanly |
| Dodge applies energy cost, i-frames, cooldown, and HUD readiness state | `tests/unit/hud/combatHudFeed.test.ts`, `tests/unit/game/dodgeIndicator.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Verified energy cost, initial invulnerability and the live HUD percentage on every step from 100 to 0. |
| Click-to-move string-pulls smoothly around wall corners | `tests/unit/sim/rulebook-loop-movement.test.ts`, `tests/unit/game/groundAttack.test.ts`, `tests/unit/sim/routeMovement.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Ground clicks steer diagonally toward the first visible bend and clear an L wall within 60 steps. Legacy move orders retain the 300-step hash. |
| Directional WASD input cancels active click-to-move on the same step | `tests/unit/sim/rulebook-loop-movement.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — keys win: pressing a move key clears moveTo in that step |
| Wet asphalt carries subtle momentum while ferrofluid and ochre apply drag | `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Cyan paint boosts speed and footfall events alternate stride phases cleanly | `tests/unit/sim/rulebook-loop-movement.test.ts`, `tests/unit/sim/heroLocomotion.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Over 40 live steps on cyan paint, speed peaks at 1.25 times base and wet footfall events alternate left and right. |
| Dodge spawns TSL afterimage ghosts on mid+ tiers and none on low tier | `tests/browser/actors.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium actor integration used seed 7, Tenement, test mode and forced WebGL 2 directly. After six live dodge frames mid and ultra had ghosts, low and minimal had none. No console errors. |
| Turning and accelerating apply damped rig lean without mutating ECS state | Planned check in `tests/unit/sim/heroLocomotion.test.ts` | Collex-lmux | Pending implementation |
| Foot IK grounding keeps planted sole at floor height across walk and stop-plant | `tests/browser/actors.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. All 12 stop frames after a 7.8 m/s run stay between -2 and +5 cm, including the first four frames that previously exceeded the limit. |
